/**
 * Standalone-safe Cognotik Theme Sync helper for Xmas Cookies.
 */

const SITE_STORAGE_KEY = 'cognotik:theme';

const CANONICAL_IDS = new Set([
  'mainMenu',
  'newGame',
  'hardcoreMode',
  'synthwave',
  'hydroZone',
  'jungleBiome',
  'questLog',
  'powerUp',
  'saveRoom',
  'voidRunner',
  'finalBoss',
  'lavaLevel',
  'rainbowRoad',
]);

const ALIASES = {
  dark: 'mainMenu',
  slate: 'mainMenu',
  midnight: 'mainMenu',
  cosmic: 'mainMenu',
  light: 'newGame',
  paper: 'newGame',
  ivory: 'newGame',
  classic: 'newGame',
  highContrast: 'hardcoreMode',
  contrast: 'hardcoreMode',
  blueprint: 'hydroZone',
  forest: 'jungleBiome',
  terracotta: 'questLog',
  matcha: 'powerUp',
  neon: 'synthwave',
  saveRoom: 'hydroZone',
  voidRunner: 'mainMenu',
  finalBoss: 'synthwave',
  lavaLevel: 'synthwave',
  rainbowRoad: 'questLog',
};

const LIGHT_IDS = new Set(['newGame', 'questLog', 'powerUp', 'rainbowRoad', 'light', 'paper']);

function safeGet(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

function safeSet(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
}

function safeRemove(k) {
  try {
    localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

export function createThemeSync({ gameId, themes, onApply }) {
  const byId = new Map(themes.map((t) => [t.id, t]));
  const overrideKey = `cognotik:theme:game:${gameId}`;
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  const defaultDark = byId.get('mainMenu')?.id || themes[0]?.id;
  const defaultLight = byId.get('newGame')?.id || defaultDark;

  function prefersDark() {
    return darkQuery ? darkQuery.matches : true;
  }

  function isLight(id) {
    const entry = byId.get(id);
    if (entry && entry.colorScheme) return entry.colorScheme === 'light';
    return LIGHT_IDS.has(id);
  }

  function resolveLocalTheme(choice) {
    let candidate = choice;
    if (!candidate || candidate === 'auto') {
      candidate = prefersDark() ? 'mainMenu' : 'newGame';
    }
    if (byId.has(candidate)) return candidate;
    let hop = candidate;
    for (let i = 0; i < 3; i++) {
      const next = ALIASES[hop];
      if (!next) break;
      if (byId.has(next)) return next;
      hop = next;
    }
    return isLight(candidate) ? defaultLight : defaultDark;
  }

  function readInitialChoice() {
    const urlTheme = new URLSearchParams(window.location.search).get('theme');
    if (urlTheme) return urlTheme;
    const override = safeGet(overrideKey);
    if (override && byId.has(override)) return override;
    return safeGet(SITE_STORAGE_KEY) || 'auto';
  }

  let currentChoice = 'auto';
  let currentTheme = defaultDark;

  function apply(choice, { persist = false, source = 'game', emit = true } = {}) {
    currentChoice = choice || 'auto';
    currentTheme = resolveLocalTheme(currentChoice);
    const scheme = isLight(currentTheme) ? 'light' : 'dark';

    const root = document.documentElement;
    root.setAttribute('data-theme', currentTheme);
    root.dataset.themeChoice = currentChoice;
    root.dataset.themeScheme = scheme;

    if (persist) {
      if (currentChoice === 'auto' || CANONICAL_IDS.has(currentChoice)) {
        safeSet(SITE_STORAGE_KEY, currentChoice);
        safeRemove(overrideKey);
      } else {
        safeSet(overrideKey, currentChoice);
      }
    }

    if (typeof onApply === 'function') {
      onApply(currentTheme, { choice: currentChoice, scheme, source });
    }

    if (emit) {
      document.dispatchEvent(
        new CustomEvent('cognotik:themechange', {
          detail: { choice: currentChoice, theme: currentTheme, scheme, source },
        })
      );
    }
    return currentTheme;
  }

  const onThemeEvent = (ev) => {
    const detail = ev.detail || {};
    if (detail.source === 'game') return;
    const nextChoice = detail.choice || detail.theme || 'auto';
    if (nextChoice === 'auto' || CANONICAL_IDS.has(nextChoice)) {
      safeRemove(overrideKey);
    }
    apply(nextChoice, { persist: false, source: detail.source || 'bar', emit: false });
  };
  document.addEventListener('cognotik:themechange', onThemeEvent);

  const onStorage = (ev) => {
    if (ev.key === SITE_STORAGE_KEY && ev.newValue) {
      safeRemove(overrideKey);
      apply(ev.newValue, { persist: false, source: 'storage', emit: false });
    }
  };
  window.addEventListener('storage', onStorage);

  const onSchemeChange = () => {
    if (currentChoice === 'auto') {
      apply('auto', { persist: false, source: 'system', emit: true });
    }
  };
  if (darkQuery) {
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSchemeChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSchemeChange);
  }

  apply(readInitialChoice(), { persist: false, source: 'boot', emit: false });

  return {
    select: (id) => apply(id, { persist: true, source: 'game', emit: true }),
    getChoice: () => currentChoice,
    getTheme: () => currentTheme,
  };
}
