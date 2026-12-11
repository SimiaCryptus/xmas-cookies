/**
 * Standalone-safe Cognotik Site-Wide Audio Sync helper.
 * Syncs with `cognotik:audio` localStorage and `cognotik:audiochange` events.
 */

const AUDIO_STORAGE_KEY = 'cognotik:audio';

const DEFAULT_PREFS = Object.freeze({
  muted: false,
  musicMuted: false,
  sfxMuted: false,
  volume: 1,
});

function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.min(1, Math.max(0, Math.round(n * 100) / 100));
}

function normalize(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS };
  return {
    muted: Boolean(raw.muted),
    musicMuted: Boolean(raw.musicMuted),
    sfxMuted: Boolean(raw.sfxMuted),
    volume: raw.volume === undefined ? 1 : clampVolume(raw.volume),
  };
}

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function readStored() {
  const raw = safeGet(AUDIO_STORAGE_KEY);
  if (!raw) return null;
  try {
    return normalize(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function createAudioSync({ onApply } = {}) {
  function readInitial() {
    const base = readStored() || { ...DEFAULT_PREFS };
    try {
      const params = new URLSearchParams(window.location.search);
      const muteParam = params.get('mute');
      const soundParam = params.get('sound');
      if (
        muteParam === '1' ||
        muteParam === 'true' ||
        soundParam === '0' ||
        soundParam === 'false'
      ) {
        return { ...base, muted: true };
      }
      if (
        muteParam === '0' ||
        muteParam === 'false' ||
        soundParam === '1' ||
        soundParam === 'true'
      ) {
        return { ...base, muted: false };
      }
    } catch {
      /* ignore */
    }
    return base;
  }

  let current = readInitial();

  function apply(nextPrefs, { persist = false, source = 'game', emit = true } = {}) {
    current = normalize(nextPrefs);
    document.documentElement.dataset.cognotikMuted = current.muted ? '1' : '0';

    if (persist) {
      safeSet(AUDIO_STORAGE_KEY, JSON.stringify(current));
    }
    if (typeof onApply === 'function') {
      onApply({ ...current }, { source });
    }
    if (emit) {
      document.dispatchEvent(
        new CustomEvent('cognotik:audiochange', { detail: { ...current, source } })
      );
      document.dispatchEvent(
        new CustomEvent('cognotik:settingschange', {
          detail: { section: 'audio', value: { ...current }, source },
        })
      );
    }
    return { ...current };
  }

  const onAudioEvent = (ev) => {
    const detail = ev && ev.detail;
    if (!detail || detail.source === 'game') return;
    apply(detail, { persist: false, source: detail.source || 'bar', emit: false });
  };
  document.addEventListener('cognotik:audiochange', onAudioEvent);

  const onStorage = (ev) => {
    if (ev.key !== AUDIO_STORAGE_KEY) return;
    apply(readStored() || { ...DEFAULT_PREFS }, { persist: false, source: 'storage', emit: false });
  };
  window.addEventListener('storage', onStorage);

  apply(current, { persist: false, source: 'boot', emit: false });

  return {
    get: () => ({ ...current }),
    isMuted: () => Boolean(current.muted),
    isSfxMuted: () => Boolean(current.muted || current.sfxMuted),
    getVolume: () => current.volume,
    toggleMute: () =>
      apply({ ...current, muted: !current.muted }, { persist: true, source: 'game', emit: true }),
    destroy: () => {
      document.removeEventListener('cognotik:audiochange', onAudioEvent);
      window.removeEventListener('storage', onStorage);
    },
  };
}
