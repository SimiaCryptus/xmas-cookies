(() => {
  try {
    const supported = new Set([
      'mainMenu',
      'newGame',
      'hardcoreMode',
      'synthwave',
      'hydroZone',
      'jungleBiome',
      'questLog',
      'powerUp',
    ]);
    const aliases = {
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
    const lightSet = new Set(['newGame', 'questLog', 'powerUp', 'rainbowRoad']);
    const urlTheme = new URLSearchParams(location.search).get('theme');
    const override = localStorage.getItem('cognotik:theme:game:xmas-cookies');
    const choice =
      urlTheme ||
      (override && supported.has(override) ? override : null) ||
      localStorage.getItem('cognotik:theme') ||
      'auto';
    const dark = !window.matchMedia || matchMedia('(prefers-color-scheme: dark)').matches;
    let resolved = choice === 'auto' ? (dark ? 'mainMenu' : 'newGame') : choice;
    for (let i = 0; i < 3 && !supported.has(resolved); i++) {
      const next = aliases[resolved];
      if (!next) break;
      resolved = next;
    }
    if (!supported.has(resolved)) resolved = lightSet.has(choice) ? 'newGame' : 'mainMenu';
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.dataset.themeChoice = choice;
    root.dataset.themeScheme = lightSet.has(resolved) ? 'light' : 'dark';
  } catch {
    document.documentElement.setAttribute('data-theme', 'mainMenu');
    document.documentElement.dataset.themeChoice = 'auto';
    document.documentElement.dataset.themeScheme = 'dark';
  }
})();
