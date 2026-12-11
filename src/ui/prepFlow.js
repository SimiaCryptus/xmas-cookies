/**
 * Interactive 4-step Kitchen Prep Flow overlay.
 * Guides the player through the real recipe from idea.md and carries their
 * custom food-coloring tint and marshmallow gloss into the Baking Studio.
 */

import { DOUGH_TINTS } from '../core/palette.js';
import { PrepRenderer } from '../render/prepRenderer.js';

export function createPrepFlow({ modalEl, sfx, onFinish }) {
  const canvas = modalEl.querySelector('#prep-canvas');
  const titleEl = modalEl.querySelector('#prep-step-title');
  const descEl = modalEl.querySelector('#prep-step-desc');
  const actionsEl = modalEl.querySelector('#prep-actions');
  const stepDots = modalEl.querySelectorAll('.prep-step-dot');
  const renderer = new PrepRenderer(canvas);

  let rafId = null;
  let lastTime = 0;

  const state = {
    open: false,
    step: 0, // 0: wax paper, 1: melt butter+marshmallows, 2: tint & fold cornflakes
    paperProgress: 0.12,
    meltProgress: 0,
    heating: false,
    microwaveCycles: 0,
    stirAngle: 0,
    tintId: 'holly-green',
    dropsAdded: 0,
    extractsAdded: false,
    flakesAdded: false,
    foldProgress: 0,
  };

  function reset(initialTint = 'holly-green') {
    state.step = 0;
    state.paperProgress = 0.12;
    state.meltProgress = 0;
    state.heating = false;
    state.microwaveCycles = 0;
    state.stirAngle = 0;
    state.tintId = initialTint;
    state.dropsAdded = 0;
    state.extractsAdded = false;
    state.flakesAdded = false;
    state.foldProgress = 0;
    renderControls();
  }

  function renderControls() {
    stepDots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === state.step);
      dot.classList.toggle('done', idx < state.step);
    });

    actionsEl.innerHTML = '';

    if (state.step === 0) {
      titleEl.textContent = 'Step 1 of 3 · Line the Baking Tray';
      descEl.textContent = 'Unroll waxed paper smoothly across your baking sheet so the sticky marshmallow cookies lift right off.';

      const btn = document.createElement('button');
      btn.className = 'btn btn-primary';
      btn.textContent = state.paperProgress >= 0.99 ? 'Waxed Paper Ready →' : 'Unroll Waxed Paper';
      btn.addEventListener('click', () => {
        sfx.unlock();
        sfx.playSprinkle();
        if (state.paperProgress < 0.99) {
          state.paperProgress = 1;
          renderControls();
        } else {
          state.step = 1;
          renderControls();
        }
      });
      actionsEl.appendChild(btn);
    } else if (state.step === 1) {
      titleEl.textContent = 'Step 2 of 3 · Melt Butter & Marshmallows';
      descEl.textContent =
        '½ cup butter + 4 cups mini marshmallows. Microwave 2 minutes, stir, then microwave 2 minutes more and stir smooth!';

      const zapBtn = document.createElement('button');
      zapBtn.className = 'btn btn-primary';
      zapBtn.disabled = state.heating || state.microwaveCycles >= 2;
      zapBtn.textContent =
        state.heating
          ? 'Microwaving…'
          : state.microwaveCycles === 0
            ? 'Microwave 2 min (1/2)'
            : state.microwaveCycles === 1
              ? 'Microwave 2 min (2/2)'
              : 'Melted! ✓';
      zapBtn.addEventListener('click', () => {
        sfx.unlock();
        if (state.heating || state.microwaveCycles >= 2) return;
        state.heating = true;
        renderControls();
        setTimeout(() => {
          state.heating = false;
          state.microwaveCycles++;
          state.meltProgress = Math.min(1, state.meltProgress + 0.42);
          sfx.playDing();
          renderControls();
        }, 700);
      });
      actionsEl.appendChild(zapBtn);

      const stirBtn = document.createElement('button');
      stirBtn.className = 'btn';
      stirBtn.textContent = 'Stir with Spatula';
      stirBtn.addEventListener('click', () => {
        sfx.unlock();
        sfx.playSculpt();
        state.stirAngle += 1.4;
        state.meltProgress = Math.min(1, state.meltProgress + 0.14);
        renderControls();
      });
      actionsEl.appendChild(stirBtn);

      if (state.meltProgress >= 0.78) {
        const nextBtn = document.createElement('button');
        nextBtn.className = 'btn btn-accent';
        nextBtn.textContent = 'Next: Tint & Cornflakes →';
        nextBtn.addEventListener('click', () => {
          state.step = 2;
          renderControls();
        });
        actionsEl.appendChild(nextBtn);
      }
    } else {
      titleEl.textContent = 'Step 3 of 3 · Tint, Flavor & Fold Cornflakes';
      descEl.textContent =
        'Pick your food coloring, add ½ tsp almond & vanilla extract, then gently fold in 4 cups of cornflakes to coat!';

      // Color swatch picker
      const swatchRow = document.createElement('div');
      swatchRow.className = 'prep-swatches';
      for (const tint of DOUGH_TINTS) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'swatch-btn' + (state.tintId === tint.id ? ' active' : '');
        sw.style.background = tint.swatch;
        sw.title = tint.name;
        sw.setAttribute('aria-label', tint.name);
        sw.addEventListener('click', () => {
          sfx.unlock();
          sfx.playCandyPlink(1);
          state.tintId = tint.id;
          state.dropsAdded = Math.max(1, state.dropsAdded + 1);
          renderControls();
        });
        swatchRow.appendChild(sw);
      }
      actionsEl.appendChild(swatchRow);

      const btnRow = document.createElement('div');
      btnRow.className = 'prep-btn-row';

      const extBtn = document.createElement('button');
      extBtn.className = 'btn';
      extBtn.textContent = state.extractsAdded ? 'Almond & Vanilla ✓' : 'Add Almond & Vanilla';
      extBtn.disabled = state.extractsAdded;
      extBtn.addEventListener('click', () => {
        sfx.unlock();
        sfx.playCandyPlink(2);
        state.extractsAdded = true;
        if (state.dropsAdded === 0) state.dropsAdded = 1;
        renderControls();
      });
      btnRow.appendChild(extBtn);

      const flakeBtn = document.createElement('button');
      flakeBtn.className = 'btn btn-primary';
      flakeBtn.textContent = !state.flakesAdded
        ? 'Pour 4 Cups Cornflakes'
        : state.foldProgress < 1
          ? `Fold Gently (${Math.round(state.foldProgress * 100)}%)`
          : 'Coated & Ready! ✓';
      flakeBtn.addEventListener('click', () => {
        sfx.unlock();
        sfx.playCrunch();
        if (!state.flakesAdded) {
          state.flakesAdded = true;
          if (state.dropsAdded === 0) state.dropsAdded = 1;
          state.foldProgress = 0.35;
        } else {
          state.stirAngle += 1.25;
          state.foldProgress = Math.min(1, state.foldProgress + 0.34);
        }
        renderControls();
      });
      btnRow.appendChild(flakeBtn);

      if (state.flakesAdded && state.foldProgress >= 0.95) {
        const doneBtn = document.createElement('button');
        doneBtn.className = 'btn btn-accent';
        doneBtn.textContent = 'Start Scooping Cookies →';
        doneBtn.addEventListener('click', () => {
          sfx.playChime();
          close();
          onFinish({
            tintId: state.tintId,
            batchGloss: state.extractsAdded ? 1.15 : 1.0,
          });
        });
        btnRow.appendChild(doneBtn);
      }

      actionsEl.appendChild(btnRow);
    }
  }

  // Interactive pointer drag on the prep canvas (unroll wax paper or stir bowl!)
  let dragging = false;
  let lastX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    sfx.unlock();
    dragging = true;
    lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    if (state.step === 0) {
      state.paperProgress = Math.max(0.12, Math.min(1, state.paperProgress + dx / 260));
      if (state.paperProgress >= 0.99) renderControls();
    } else if (state.step === 1) {
      state.stirAngle += dx * 0.03;
      state.meltProgress = Math.min(1, state.meltProgress + Math.abs(dx) * 0.0018);
      if (state.meltProgress >= 0.78) renderControls();
    } else if (state.step === 2 && state.flakesAdded) {
      state.stirAngle += dx * 0.03;
      state.foldProgress = Math.min(1, state.foldProgress + Math.abs(dx) * 0.0025);
      if (state.foldProgress >= 0.95) renderControls();
    }
  });
  canvas.addEventListener('pointerup', () => {
    dragging = false;
  });

  function tick(ts) {
    if (!state.open) return;
    const dt = lastTime ? Math.min(0.05, (ts - lastTime) / 1000) : 0.016;
    lastTime = ts;
    if (state.heating) {
      state.stirAngle += dt * 0.6;
    }
    renderer.render(state, dt);
    rafId = requestAnimationFrame(tick);
  }

  function open(initialTint = 'holly-green') {
    reset(initialTint);
    state.open = true;
    modalEl.hidden = false;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  }

  function close() {
    state.open = false;
    modalEl.hidden = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  modalEl.querySelector('#prep-close-btn')?.addEventListener('click', close);
  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) close();
  });

  return { open, close };
}
