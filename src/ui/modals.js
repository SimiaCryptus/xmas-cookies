/**
 * Modals controller: Real Recipe Card, Cookie Tin Gallery, and Share / PNG Export.
 */

import { encodeTrayHash, deserializeTray } from '../core/serializer.js';
import { exportTrayPng, createTrayThumbnail } from '../render/exporter.js';

export function setupModals({
  model,
  renderer,
  cookieTin,
  sfx,
  onTrayLoaded,
  onTinChanged,
  showToast,
}) {
  const recipeModal = document.getElementById('recipe-modal');
  const tinModal = document.getElementById('tin-modal');
  const shareModal = document.getElementById('share-modal');

  function closeAll() {
    recipeModal.hidden = true;
    tinModal.hidden = true;
    shareModal.hidden = true;
  }

  for (const modal of [recipeModal, tinModal, shareModal]) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAll();
    });
    modal.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', closeAll);
    });
  }

  // Cookie Tin gallery rendering
  const tinGrid = document.getElementById('tin-grid');
  const tinNameInput = document.getElementById('tin-save-name');
  const tinSaveBtn = document.getElementById('tin-save-btn');

  function renderTin() {
    const entries = cookieTin.list();
    tinGrid.innerHTML = '';
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'muted-note';
      empty.textContent =
        'Your Cookie Tin is empty. Save your current baking sheet above to keep it here!';
      tinGrid.appendChild(empty);
      return;
    }
    for (const item of entries) {
      const card = document.createElement('div');
      card.className = 'tin-card';

      const img = document.createElement('img');
      img.src = item.thumb || '';
      img.alt = item.name;
      img.className = 'tin-thumb';
      card.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'tin-meta';
      const title = document.createElement('strong');
      title.textContent = item.name;
      meta.appendChild(title);

      const actions = document.createElement('div');
      actions.className = 'tin-actions';

      const loadBtn = document.createElement('button');
      loadBtn.className = 'btn btn-sm btn-primary';
      loadBtn.textContent = 'Open';
      loadBtn.addEventListener('click', () => {
        model.pushUndo();
        deserializeTray(item.data, model);
        onTrayLoaded();
        sfx.playChime();
        closeAll();
        showToast(`Opened "${item.name}" from Cookie Tin`);
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => {
        cookieTin.remove(item.id);
        renderTin();
        if (onTinChanged) onTinChanged();
      });

      actions.appendChild(loadBtn);
      actions.appendChild(delBtn);
      meta.appendChild(actions);
      card.appendChild(meta);
      tinGrid.appendChild(card);
    }
  }

  tinSaveBtn.addEventListener('click', () => {
    if (model.isEmpty()) {
      showToast('Scoop some cornflakes onto the tray before saving!');
      return;
    }
    const name = tinNameInput.value.trim() || 'Holiday Wreaths';
    const thumb = createTrayThumbnail(renderer, model);
    cookieTin.saveTray(name, model, thumb);
    tinNameInput.value = '';
    sfx.playChime();
    renderTin();
    if (onTinChanged) onTinChanged();
    showToast(`Saved "${name}" to your Cookie Tin!`);
  });

  // Share & PNG Export modal
  const shareUrlInput = document.getElementById('share-url-input');
  const copyShareBtn = document.getElementById('copy-share-btn');
  const exportPngBtn = document.getElementById('export-png-btn');

  function openShare() {
    closeAll();
    const encoded = encodeTrayHash(model);
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#cookie=${encoded}`;
    shareUrlInput.value = url;
    try {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#cookie=${encoded}`
      );
    } catch {
      /* ignore */
    }
    shareModal.hidden = false;
  }

  copyShareBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareUrlInput.value);
      showToast('Share link copied to clipboard!');
    } catch {
      shareUrlInput.select();
      document.execCommand('copy');
      showToast('Share link copied!');
    }
  });

  exportPngBtn.addEventListener('click', () => {
    exportTrayPng(renderer, model);
    sfx.playChime();
    showToast('Downloaded PNG postcard!');
  });

  return {
    openRecipe: () => {
      closeAll();
      recipeModal.hidden = false;
    },
    openTin: () => {
      closeAll();
      renderTin();
      tinModal.hidden = false;
    },
    openShare,
    closeAll,
  };
}
