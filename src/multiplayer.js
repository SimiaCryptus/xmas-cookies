/**
 * Multiplayer adapter for Xmas Cookies:
 * - Collaborative Free Bake (2-6P shared waxed-paper baking sheet)
 * - Collaborative Multi-Order Fulfillment (2-6P shared Holiday Order queue)
 *
 * Connects to window.CognotikMultiplayer (/js/multiplayer.js).
 * Zero network activity in single-player when no ?room= is active.
 */

import {
  applyTrayAction,
  createMultiOrderShiftState,
  getActiveShiftOrder,
  getSeatColor,
  selectShiftSlot,
  submitShiftOrder,
} from './core/mpProtocol.js';
import { getOrderById } from './core/orders.js';
import { hashSeed } from './core/rng.js';

const FLUSH_INTERVAL_MS = 130;
const CURSOR_INTERVAL_MS = 220;
const CURSOR_STALE_MS = 4000;

function esc(str) {
  return String(str ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

function generateShiftSeed() {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    return ((bytes[0] << 24) >>> 0) + ((bytes[1] << 16) >>> 0) + ((bytes[2] << 8) >>> 0) + bytes[3];
  }
  return Math.floor(Math.random() * 1e9);
}

export function createMultiplayerAdapter({
  model,
  state,
  fx,
  sfx,
  hudEl,
  orderQueueEl,
  onSyncUi,
  onStencilChange,
  onApplyOrder,
  onAutoSaveTin,
  showToast,
  requestRender,
}) {
  let active = false;
  let roomId = null;
  let mode = 'free_bake'; // 'free_bake' | 'multi_orders'
  let hostId = null;
  let myUid = null;
  let players = [];
  let connected = false;
  let roomClosedReason = '';
  let qrExpanded = false;
  let qrUserToggled = false;
  let copyFeedbackActive = false;
  let copyFeedbackTimer = null;

  // Multi-order shift state
  let shiftState = null;

  // Seat assignments & baker contributions
  const seatByUid = new Map();
  const actionsByUid = new Map();
  const remoteCursors = new Map(); // uid -> { x, y, tool, radius, name, color, updatedAt }

  // Throttled local stroke buffers (keeps socket traffic well below 10 events/sec)
  let pendingScoop = null; // { points: [], radius, tintId, seed }
  let pendingSculpt = null; // { mode, ops: [], radius, strength }
  let pendingCandy = null; // { type, variant, items: [] }
  let pendingErase = null; // { target, radius, points: [] }
  let flushTimer = null;

  let lastCursorSendTs = 0;
  let lastCursorX = -999;
  let lastCursorY = -999;

  function isHost() {
    return Boolean(myUid && hostId && myUid === hostId);
  }

  function syncSeats(list) {
    const used = new Set(seatByUid.values());
    for (const p of list) {
      if (!p || !p.uid) continue;
      if (seatByUid.has(p.uid)) continue;
      if (typeof p.seat === 'number' && p.seat >= 0 && !used.has(p.seat % 6)) {
        seatByUid.set(p.uid, p.seat % 6);
        used.add(p.seat % 6);
      } else {
        let s = 0;
        while (used.has(s) && s < 6) s++;
        seatByUid.set(p.uid, s % 6);
        used.add(s % 6);
      }
    }
  }

  function getSeatIndex(uid) {
    if (!uid) return 0;
    if (!seatByUid.has(uid)) syncSeats([{ uid }]);
    return seatByUid.get(uid) ?? 0;
  }

  function getPlayerName(uid) {
    const p = players.find((pl) => pl.uid === uid);
    return (p && p.name) || 'Baker';
  }

  function recordBakerAction(uid, weight = 1) {
    if (!uid) return;
    actionsByUid.set(uid, (actionsByUid.get(uid) || 0) + weight);
  }

  function updateRemoteCursor(uid, x, y, tool, radius) {
    if (!uid || uid === myUid) return;
    remoteCursors.set(uid, {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      tool: tool || 'scoop',
      radius: Number(radius) || 24,
      name: getPlayerName(uid),
      color: getSeatColor(getSeatIndex(uid)),
      updatedAt: Date.now(),
    });
  }

  function getRemoteCursors() {
    if (!active || remoteCursors.size === 0) return [];
    const now = Date.now();
    const out = [];
    for (const [uid, rc] of remoteCursors.entries()) {
      const age = now - rc.updatedAt;
      if (age > CURSOR_STALE_MS) {
        remoteCursors.delete(uid);
        continue;
      }
      const alpha = age > 2500 ? 1 - (age - 2500) / (CURSOR_STALE_MS - 2500) : 1;
      out.push({ ...rc, alpha });
    }
    return out;
  }

  function hasActiveRemoteCursors() {
    return active && remoteCursors.size > 0;
  }

  function sendRaw(type, payload = {}, opts = {}) {
    if (!active || !window.CognotikMultiplayer) return false;
    return window.CognotikMultiplayer.send(type, payload, opts);
  }

  function flushBuffers() {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (!active) {
      pendingScoop = null;
      pendingSculpt = null;
      pendingCandy = null;
      pendingErase = null;
      return;
    }

    if (pendingScoop && pendingScoop.points.length) {
      sendRaw('tray:scoop', pendingScoop);
      pendingScoop = null;
    }
    if (pendingSculpt && pendingSculpt.ops.length) {
      sendRaw('tray:sculpt', pendingSculpt);
      pendingSculpt = null;
    }
    if (pendingCandy && pendingCandy.items.length) {
      sendRaw('tray:candy', pendingCandy);
      pendingCandy = null;
    }
    if (pendingErase && pendingErase.points.length) {
      sendRaw('tray:erase', pendingErase);
      pendingErase = null;
    }
  }

  function scheduleFlush() {
    if (!flushTimer) {
      flushTimer = setTimeout(flushBuffers, FLUSH_INTERVAL_MS);
    }
  }

  function applyActiveShiftOrderToStudio({ clearTray = true } = {}) {
    if (!shiftState) return;
    const activeInfo = getActiveShiftOrder(shiftState);
    if (!activeInfo) return;
    if (clearTray) {
      model.clear({ recordUndo: false });
    }
    onApplyOrder(activeInfo.order);
    renderOrderQueue();
  }

  function renderHud() {
    if (!hudEl) return;
    if (!active || !roomId) {
      hudEl.hidden = true;
      hudEl.innerHTML = '';
      return;
    }

    hudEl.hidden = false;
    const mp = window.CognotikMultiplayer;
    const mpState = mp ? mp.getState() : { connected: false, shareUrl: window.location.href };
    const isConn = Boolean(connected || mpState.connected);
    const onlineCount = players.filter((p) => p.connected).length;
    const waiting = onlineCount < 2;
    const showQr = qrUserToggled ? qrExpanded : waiting;
    const shareUrl = mpState.shareUrl || window.location.href;
    const qrSvg =
      showQr && mp && typeof mp.renderQrSvg === 'function' ? mp.renderQrSvg(shareUrl, 120) : '';

    const modeTitle = mode === 'multi_orders' ? 'Co-op Orders' : 'Co-op Free Bake';
    const statusPill = roomClosedReason
      ? '<span class="mp-pill warn">Closed</span>'
      : isConn
        ? '<span class="mp-pill">Live</span>'
        : '<span class="mp-pill warn">Reconnecting…</span>';

    const rosterHtml = players
      .map((p) => {
        const color = getSeatColor(getSeatIndex(p.uid));
        const you = p.uid === myUid ? ' (you)' : '';
        const hostBadge = p.uid === hostId ? ' ★' : '';
        const count = actionsByUid.get(p.uid) || 0;
        return `
          <li class="mp-roster-row${p.connected ? '' : ' offline'}">
            <span class="mp-roster-name">
              <span class="mp-seat-dot" style="background:${color}"></span>
              <span>${esc(p.name)}${you}${hostBadge}</span>
            </span>
            <span class="mp-roster-stat">${count > 0 ? `${count} ops` : 'ready'}</span>
          </li>
        `;
      })
      .join('');

    const qrHtml = showQr
      ? `
        <div class="mp-qr-wrap">
          ${qrSvg ? `<div class="mp-qr-svg">${qrSvg}</div>` : ''}
          <p class="mp-qr-caption">
            ${waiting ? 'Share link or scan QR to bake together (no login needed).' : 'Invite another baker to this tray:'}
          </p>
          <button type="button" class="btn btn-sm btn-primary" data-mp-action="copy">
            ${copyFeedbackActive ? 'Copied!' : 'Copy Invite Link'}
          </button>
        </div>
      `
      : '';

    hudEl.innerHTML = `
      <div class="mp-hud-head">
        <div class="mp-hud-title">
          <span>🍪 ${esc(modeTitle)}</span>
          ${statusPill}
        </div>
        <div class="mp-hud-btns">
          <button type="button" class="btn btn-sm" data-mp-action="toggle-qr">${showQr ? 'Hide' : 'Invite'}</button>
          <button type="button" class="btn btn-sm btn-danger" data-mp-action="leave">Leave</button>
        </div>
      </div>
      ${qrHtml}
      <ul class="mp-roster">
        ${rosterHtml || '<li class="mp-roster-row offline">Connecting…</li>'}
      </ul>
    `;

    hudEl.querySelectorAll('[data-mp-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const act = btn.getAttribute('data-mp-action');
        if (act === 'toggle-qr') {
          qrUserToggled = true;
          qrExpanded = !showQr;
          renderHud();
        } else if (act === 'copy') {
          const url = mp ? mp.getShareUrl() : window.location.href;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(url);
            } else {
              window.prompt('Copy invite link:', url);
            }
            copyFeedbackActive = true;
            renderHud();
            clearTimeout(copyFeedbackTimer);
            copyFeedbackTimer = setTimeout(() => {
              copyFeedbackActive = false;
              renderHud();
            }, 1600);
          } catch {
            window.prompt('Copy invite link:', url);
          }
        } else if (act === 'leave') {
          if (mp) mp.leaveRoom();
        }
      });
    });
  }

  function renderOrderQueue() {
    if (!orderQueueEl) return;
    if (!active || mode !== 'multi_orders' || !shiftState) {
      orderQueueEl.hidden = true;
      orderQueueEl.innerHTML = '';
      return;
    }

    orderQueueEl.hidden = false;
    const total = shiftState.orders.length;
    const done = shiftState.completedCount;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const maxStars = total * 3;

    const chipsHtml = shiftState.orders
      .map((item) => {
        const ord = getOrderById(item.orderId);
        const isCurrent = item.slot === shiftState.activeSlot;
        const isDone = item.status === 'completed';
        const shortTitle = ord.title.split(' ').slice(-1)[0];
        const icon = isDone ? `✓ ${'★'.repeat(item.stars)}` : isCurrent ? '▶' : `${item.slot + 1}.`;
        return `
          <button
            type="button"
            class="mp-queue-chip${isCurrent ? ' active' : ''}${isDone ? ' completed' : ''}"
            data-mp-slot="${item.slot}"
            title="${esc(ord.title)} — ${esc(ord.customer)}${isDone ? ` (Delivered by ${esc(item.submittedByName)})` : ''}"
          >
            <span>${icon}</span>
            <span>${esc(shortTitle)}</span>
          </button>
        `;
      })
      .join('');

    const completeBanner = shiftState.shiftComplete
      ? `
        <div class="mp-shift-done">
          <strong>🎉 Shift Complete! ${shiftState.totalStars}/${maxStars} ★</strong>
          ${
            isHost()
              ? '<button type="button" class="btn btn-sm btn-primary" data-mp-action="new-shift">Start New Shift</button>'
              : '<span>Waiting for host to start a new shift…</span>'
          }
        </div>
      `
      : '';

    orderQueueEl.innerHTML = `
      <div class="mp-queue-head">
        <span>🎄 Bakery Shift #${shiftState.shiftId}</span>
        <span>${done}/${total} · ★ ${shiftState.totalStars}/${maxStars}</span>
      </div>
      <div class="mp-queue-bar">
        <div class="mp-queue-bar-fill" style="width:${pct}%"></div>
      </div>
      <div class="mp-queue-chips">${chipsHtml}</div>
      ${completeBanner}
    `;

    orderQueueEl.querySelectorAll('[data-mp-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.getAttribute('data-mp-slot'));
        if (!Number.isInteger(slot) || slot === shiftState.activeSlot) return;
        sendOrderSelect(slot);
      });
    });

    const newShiftBtn = orderQueueEl.querySelector('[data-mp-action="new-shift"]');
    if (newShiftBtn) {
      newShiftBtn.addEventListener('click', () => {
        sendNewShift();
      });
    }
  }

  function sendOrderSelect(slot) {
    if (!active || mode !== 'multi_orders' || !shiftState) return;
    flushBuffers();
    sendRaw('order:select', { shiftId: shiftState.shiftId, slot });
  }

  function sendOrderSubmit(stars) {
    if (!active || mode !== 'multi_orders' || !shiftState) return false;
    const entry = shiftState.orders[shiftState.activeSlot];
    if (!entry || entry.status === 'completed') return false;
    flushBuffers();
    return sendRaw(
      'order:submit',
      {
        shiftId: shiftState.shiftId,
        slot: shiftState.activeSlot,
        stars,
        name: getPlayerName(myUid),
      },
      { claimKey: `order-submit:${shiftState.shiftId}:${shiftState.activeSlot}` }
    );
  }

  function sendNewShift() {
    if (!active || mode !== 'multi_orders' || !shiftState || !isHost()) return;
    const nextShiftId = shiftState.shiftId + 1;
    const nextSeed = generateShiftSeed();
    flushBuffers();
    sendRaw(
      'shift:start',
      { shiftId: nextShiftId, seed: nextSeed },
      { claimKey: `shift:${nextShiftId}` }
    );
  }

  // Register with window.CognotikMultiplayer if present
  function register() {
    const mp = window.CognotikMultiplayer;
    if (!mp || typeof mp.registerGame !== 'function') return;

    mp.registerGame({
      gameId: 'xmas-cookies',
      modes: [
        {
          id: 'free_bake',
          label: 'Collaborative Free Bake (2–6P)',
          minPlayers: 2,
          maxPlayers: 6,
          turnMode: false,
        },
        {
          id: 'multi_orders',
          label: 'Collaborative Multi-Order Fulfillment (2–6P)',
          minPlayers: 2,
          maxPlayers: 6,
          turnMode: false,
        },
      ],
      getSettings: (selectedMode) => ({
        stencil: state.stencil,
        letter: state.letter,
        orderCount: selectedMode === 'multi_orders' ? 6 : 0,
      }),
      applyRoomConfig: ({
        roomId: rid,
        mode: roomMode,
        hostId: hid,
        settings,
        seed,
        myUid: uid,
        players: plist,
      }) => {
        active = true;
        roomId = rid;
        mode = roomMode === 'multi_orders' ? 'multi_orders' : 'free_bake';
        hostId = hid;
        myUid = uid;
        players = Array.isArray(plist) ? plist : [];
        connected = true;
        roomClosedReason = '';
        qrUserToggled = false;
        qrExpanded = false;
        seatByUid.clear();
        actionsByUid.clear();
        remoteCursors.clear();
        syncSeats(players);

        model.clear({ recordUndo: false });
        model.undoStack.length = 0;
        model.redoStack.length = 0;

        if (mode === 'multi_orders') {
          state.mode = 'orders';
          const count = Number(settings && settings.orderCount) || 6;
          shiftState = createMultiOrderShiftState(Number(seed) || 1225, 1, count);
          applyActiveShiftOrderToStudio({ clearTray: true });
        } else {
          state.mode = 'free';
          shiftState = null;
          if (settings && settings.stencil) {
            onStencilChange(settings.stencil, settings.letter || 'M');
          }
        }

        renderHud();
        renderOrderQueue();
        onSyncUi();
        requestRender();
        showToast(
          mode === 'multi_orders'
            ? 'Joined Collaborative Multi-Order Fulfillment!'
            : 'Joined Collaborative Free Bake!'
        );
      },
      onPresence: ({ players: plist }) => {
        players = Array.isArray(plist) ? plist : players;
        syncSeats(players);
        renderHud();
      },
      onEvent: (ev) => {
        if (!active || !ev) return;
        const { type, payload = {}, senderId, replayed } = ev;
        const isSelf = Boolean(senderId && senderId === myUid);

        if (type === 'cursor:move') {
          if (!replayed && !isSelf) {
            updateRemoteCursor(senderId, payload.x, payload.y, payload.tool, payload.radius);
            requestRender();
          }
          return;
        }

        if (type === 'tray:stencil') {
          if (!isSelf || replayed) {
            onStencilChange(payload.stencil || 'wreath', payload.letter || 'M');
          }
          return;
        }

        if (type === 'order:select' && mode === 'multi_orders' && shiftState) {
          if (Number(payload.shiftId) === shiftState.shiftId) {
            if (selectShiftSlot(shiftState, payload.slot)) {
              applyActiveShiftOrderToStudio({ clearTray: true });
              if (!replayed) {
                const info = getActiveShiftOrder(shiftState);
                showToast(
                  `${getPlayerName(senderId)} switched ticket to ${info ? info.order.title : 'next order'}.`
                );
              }
              onSyncUi();
              requestRender();
            }
          }
          return;
        }

        if (type === 'order:submit' && mode === 'multi_orders' && shiftState) {
          if (Number(payload.shiftId) !== shiftState.shiftId) return;
          const prevOrder = getOrderById(
            (shiftState.orders[payload.slot] && shiftState.orders[payload.slot].orderId) || ''
          );
          const res = submitShiftOrder(shiftState, {
            slot: payload.slot,
            stars: payload.stars,
            uid: senderId,
            name: payload.name || getPlayerName(senderId),
          });
          if (!res.accepted) return;

          recordBakerAction(senderId, 5);
          if (!replayed) {
            model.setCooled(true);
            fx.startCooling(model.nodes);
            fx.celebrate(500, 350);
            sfx.playChime();
            if (!model.isEmpty()) {
              onAutoSaveTin({
                mode: 'orders',
                order: prevOrder,
                stars: res.entry.stars,
                multiplayer: true,
              });
            }
            const starStr = '★'.repeat(res.entry.stars);
            if (res.shiftComplete) {
              showToast(
                `Shift Complete! ${res.entry.submittedByName} delivered ${prevOrder.title} (${starStr})!`
              );
            } else {
              showToast(
                `${res.entry.submittedByName} delivered ${prevOrder.title} (${starStr})! Loading next ticket…`
              );
              setTimeout(() => {
                if (active && mode === 'multi_orders' && shiftState && !shiftState.shiftComplete) {
                  applyActiveShiftOrderToStudio({ clearTray: true });
                  onSyncUi();
                  requestRender();
                }
              }, 1200);
            }
          } else if (!res.shiftComplete) {
            applyActiveShiftOrderToStudio({ clearTray: true });
          }

          renderHud();
          renderOrderQueue();
          onSyncUi();
          requestRender();
          return;
        }

        if (type === 'shift:start' && mode === 'multi_orders') {
          const nextId = Number(payload.shiftId) || (shiftState ? shiftState.shiftId + 1 : 2);
          const nextSeed = Number(payload.seed) || 1225;
          shiftState = createMultiOrderShiftState(nextSeed, nextId, 6);
          applyActiveShiftOrderToStudio({ clearTray: true });
          if (!replayed) {
            sfx.playChime();
            showToast(`Bakery Shift #${nextId} started — 6 fresh Holiday Orders!`);
          }
          renderOrderQueue();
          onSyncUi();
          requestRender();
          return;
        }

        // Collaborative tray strokes & actions
        if (type.startsWith('tray:') || type === 'state:snapshot') {
          recordBakerAction(senderId, 1);

          // Update remote cursor from stroke coordinates
          if (!replayed && !isSelf) {
            if (type === 'tray:scoop' && payload.points?.length) {
              const last = payload.points[payload.points.length - 1];
              updateRemoteCursor(senderId, last[0], last[1], 'scoop', payload.radius);
            } else if (type === 'tray:sculpt' && payload.ops?.length) {
              const last = payload.ops[payload.ops.length - 1];
              updateRemoteCursor(senderId, last[0], last[1], 'sculpt', payload.radius);
            } else if (type === 'tray:candy' && payload.items?.length) {
              const last = payload.items[payload.items.length - 1];
              updateRemoteCursor(senderId, last[0], last[1], 'candy', 18);
            } else if (type === 'tray:icing' && payload.points?.length) {
              const last = payload.points[payload.points.length - 1];
              updateRemoteCursor(senderId, last[0], last[1], 'icing', payload.width + 6);
            } else if (type === 'tray:erase' && payload.points?.length) {
              const last = payload.points[payload.points.length - 1];
              updateRemoteCursor(senderId, last[0], last[1], 'erase', payload.radius);
            }
          }

          // Skip re-applying our own live strokes (already applied optimistically)
          if (isSelf && !replayed) {
            renderHud();
            return;
          }

          const applied = applyTrayAction(model, type, payload);
          if (applied.changed) {
            if (!replayed && applied.fxType === 'cool') {
              fx.startCooling(model.nodes);
              sfx.playChime();
              showToast(`${getPlayerName(senderId)} cooled & set the baking sheet!`);
            }
            onSyncUi();
            requestRender();
          }
          renderHud();
        }
      },
      onReplayEnd: () => {
        onSyncUi();
        renderHud();
        renderOrderQueue();
        requestRender();
      },
      onDisconnect: () => {
        connected = false;
        renderHud();
      },
      onRoomClosed: ({ reason }) => {
        roomClosedReason = reason || 'closed';
        connected = false;
        renderHud();
        showToast(`Multiplayer room closed (${roomClosedReason}).`);
      },
      onLeave: () => {
        flushBuffers();
        active = false;
        roomId = null;
        shiftState = null;
        players = [];
        connected = false;
        roomClosedReason = '';
        remoteCursors.clear();
        renderHud();
        renderOrderQueue();
        onSyncUi();
        requestRender();
        showToast('Left multiplayer room — back in solo kitchen.');
      },
    });
  }

  register();

  return {
    isActive: () => active,
    getMode: () => mode,
    getActiveOrder: () => {
      if (!active || mode !== 'multi_orders' || !shiftState) return null;
      const info = getActiveShiftOrder(shiftState);
      return info ? info.order : null;
    },
    getShiftState: () => shiftState,
    getRemoteCursors,
    hasActiveRemoteCursors,
    queueScoop: (x, y, { radius, tintId, seed }) => {
      if (!active) return;
      const rx = Math.round(x * 10) / 10;
      const ry = Math.round(y * 10) / 10;
      if (
        pendingScoop &&
        (pendingScoop.radius !== radius ||
          pendingScoop.tintId !== tintId ||
          pendingScoop.points.length >= 24)
      ) {
        flushBuffers();
      }
      if (!pendingScoop) {
        pendingScoop = {
          points: [[rx, ry]],
          radius,
          tintId,
          seed: seed ?? hashSeed(Date.now(), Math.round(rx), Math.round(ry)),
        };
      } else {
        pendingScoop.points.push([rx, ry]);
      }
      scheduleFlush();
    },
    queueSculpt: (sculptMode, x, y, dx, dy, { radius, strength }) => {
      if (!active) return;
      const rx = Math.round(x * 10) / 10;
      const ry = Math.round(y * 10) / 10;
      const rdx = Math.round((dx || 0) * 10) / 10;
      const rdy = Math.round((dy || 0) * 10) / 10;
      if (
        pendingSculpt &&
        (pendingSculpt.mode !== sculptMode ||
          pendingSculpt.radius !== radius ||
          pendingSculpt.ops.length >= 20)
      ) {
        flushBuffers();
      }
      if (!pendingSculpt) {
        pendingSculpt = { mode: sculptMode, ops: [[rx, ry, rdx, rdy]], radius, strength };
      } else {
        pendingSculpt.ops.push([rx, ry, rdx, rdy]);
      }
      scheduleFlush();
    },
    queueCandy: (type, variant, x, y, seed) => {
      if (!active) return;
      const rx = Math.round(x * 10) / 10;
      const ry = Math.round(y * 10) / 10;
      if (
        pendingCandy &&
        (pendingCandy.type !== type ||
          pendingCandy.variant !== variant ||
          pendingCandy.items.length >= 16)
      ) {
        flushBuffers();
      }
      if (!pendingCandy) {
        pendingCandy = { type, variant, items: [[rx, ry, seed]] };
      } else {
        pendingCandy.items.push([rx, ry, seed]);
      }
      scheduleFlush();
    },
    sendIcingStroke: (stroke) => {
      if (!active || !stroke || !stroke.points?.length) return;
      flushBuffers();
      // Chunk large strokes so every WS frame stays well below 4KB
      const CHUNK = 55;
      for (let i = 0; i < stroke.points.length; i += CHUNK - 1) {
        const slice = stroke.points
          .slice(i, i + CHUNK)
          .map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]);
        if (slice.length) {
          sendRaw('tray:icing', { color: stroke.color, width: stroke.width, points: slice });
        }
        if (i + CHUNK >= stroke.points.length) break;
      }
    },
    queueErase: (target, radius, x, y) => {
      if (!active) return;
      const rx = Math.round(x * 10) / 10;
      const ry = Math.round(y * 10) / 10;
      if (
        pendingErase &&
        (pendingErase.target !== target ||
          pendingErase.radius !== radius ||
          pendingErase.points.length >= 20)
      ) {
        flushBuffers();
      }
      if (!pendingErase) {
        pendingErase = { target, radius, points: [[rx, ry]] };
      } else {
        pendingErase.points.push([rx, ry]);
      }
      scheduleFlush();
    },
    flushStroke: flushBuffers,
    sendCursor: (x, y, tool, radius) => {
      if (!active) return;
      const now = Date.now();
      if (now - lastCursorSendTs < CURSOR_INTERVAL_MS) return;
      if (Math.hypot(x - lastCursorX, y - lastCursorY) < 14) return;
      lastCursorSendTs = now;
      lastCursorX = x;
      lastCursorY = y;
      sendRaw('cursor:move', {
        x: Math.round(x),
        y: Math.round(y),
        tool,
        radius: Math.round(radius || 24),
      });
    },
    sendStencil: (stencil, letter) => {
      if (!active || mode !== 'free_bake') return;
      sendRaw('tray:stencil', { stencil, letter });
    },
    sendClear: () => {
      if (!active) return;
      flushBuffers();
      sendRaw('tray:clear', {});
    },
    sendCool: () => {
      if (!active) return;
      flushBuffers();
      sendRaw('tray:cool', {});
    },
    submitActiveOrder: sendOrderSubmit,
    selectNextPendingOrder: () => {
      if (!active || mode !== 'multi_orders' || !shiftState) return;
      const len = shiftState.orders.length;
      for (let off = 1; off <= len; off++) {
        const idx = (shiftState.activeSlot + off) % len;
        if (shiftState.orders[idx].status === 'pending') {
          sendOrderSelect(idx);
          return;
        }
      }
      sendOrderSelect((shiftState.activeSlot + 1) % len);
    },
  };
}
