/**
 * Food-coloring marshmallow tints, icing colors, and candy palettes.
 * Appetizing, high-contrast food colors independent of UI dark/light mode.
 */

export const DOUGH_TINTS = [
  {
    id: 'holly-green',
    name: 'Holly Green',
    glaze: '#238a46',
    flakeBase: '#2fa857',
    flakeLight: '#68d483',
    flakeEdge: '#15592c',
    flakeWarm: '#9ec458',
    swatch: '#2a9c50',
  },
  {
    id: 'pine-green',
    name: 'Pine Forest',
    glaze: '#17623a',
    flakeBase: '#1f7a4a',
    flakeLight: '#49ad76',
    flakeEdge: '#0e3d24',
    flakeWarm: '#6fa35a',
    swatch: '#1c7043',
  },
  {
    id: 'berry-red',
    name: 'Cranberry Red',
    glaze: '#b82532',
    flakeBase: '#d63845',
    flakeLight: '#f57680',
    flakeEdge: '#73131c',
    flakeWarm: '#e87f5a',
    swatch: '#cf3240',
  },
  {
    id: 'snow-white',
    name: 'Snow Marshmallow',
    glaze: '#e5dfd2',
    flakeBase: '#f4efe4',
    flakeLight: '#ffffff',
    flakeEdge: '#bfb39b',
    flakeWarm: '#f0dfb9',
    swatch: '#f2ece0',
  },
  {
    id: 'golden-honey',
    name: 'Golden Honey',
    glaze: '#c98a22',
    flakeBase: '#e3a634',
    flakeLight: '#ffd270',
    flakeEdge: '#87570d',
    flakeWarm: '#f2c155',
    swatch: '#e0a02c',
  },
  {
    id: 'cocoa',
    name: 'Hot Cocoa',
    glaze: '#5c341f',
    flakeBase: '#78462c',
    flakeLight: '#a66d4e',
    flakeEdge: '#381d0f',
    flakeWarm: '#9e683e',
    swatch: '#75442b',
  },
  {
    id: 'frost-blue',
    name: 'Winter Frost',
    glaze: '#2c7cb0',
    flakeBase: '#4298cf',
    flakeLight: '#8cd0f7',
    flakeEdge: '#194d70',
    flakeWarm: '#7ab8c9',
    swatch: '#3e92c9',
  },
  {
    id: 'sugar-plum',
    name: 'Sugar Plum',
    glaze: '#7c3a8c',
    flakeBase: '#994fad',
    flakeLight: '#cf8ee0',
    flakeEdge: '#4a1d57',
    flakeWarm: '#b86ea6',
    swatch: '#924ba6',
  },
];

export const DOUGH_TINT_MAP = new Map(DOUGH_TINTS.map((t) => [t.id, t]));
export const DEFAULT_TINT_ID = 'holly-green';

export function getDoughTint(id) {
  return DOUGH_TINT_MAP.get(id) || DOUGH_TINT_MAP.get(DEFAULT_TINT_ID);
}

export const ICING_COLORS = [
  { id: 'red', name: 'Ribbon Red', hex: '#d9212e', highlight: '#ff8a92', shadow: '#7d0d16' },
  { id: 'white', name: 'Snow Icing', hex: '#faf7f2', highlight: '#ffffff', shadow: '#bdb5a8' },
  { id: 'gold', name: 'Festive Gold', hex: '#eab32c', highlight: '#ffe89e', shadow: '#8f650b' },
  { id: 'green', name: 'Mint Leaf', hex: '#28a653', highlight: '#85ebaa', shadow: '#135c2c' },
  { id: 'blue', name: 'Ice Blue', hex: '#4cb2eb', highlight: '#b8e7ff', shadow: '#1d658f' },
];

export const ICING_COLOR_MAP = new Map(ICING_COLORS.map((c) => [c.id, c]));

export function getIcingColor(id) {
  return ICING_COLOR_MAP.get(id) || ICING_COLORS[0];
}

export const MM_COLORS = [
  { id: 'red', hex: '#d62828', light: '#ff7575', dark: '#801010' },
  { id: 'green', hex: '#2a9d4f', light: '#73de95', dark: '#15592b' },
  { id: 'yellow', hex: '#f4c430', light: '#ffeb99', dark: '#9e780c' },
  { id: 'blue', hex: '#1d78c9', light: '#75bdfc', dark: '#0e4273' },
  { id: 'orange', hex: '#ee7522', light: '#ffb67a', dark: '#913e08' },
  { id: 'brown', hex: '#59331d', light: '#966345', dark: '#2e170a' },
];

export const SPRINKLE_PALETTES = {
  holiday: ['#d92534', '#269e4d', '#ffffff', '#f2c138'],
  rainbow: ['#e63946', '#f77f00', '#fcbf49', '#2a9d8f', '#3a86ff', '#9b5de5'],
  snow: ['#ffffff', '#d9eefc', '#f5d76e', '#c7d2de'],
};

export const GUMDROP_COLORS = [
  { id: 'red', hex: '#d92b3a', light: '#ff808b', dark: '#80121c' },
  { id: 'green', hex: '#299e4d', light: '#7de09b', dark: '#145929' },
  { id: 'white', hex: '#f2efe9', light: '#ffffff', dark: '#bab3a6' },
  { id: 'orange', hex: '#eb7a23', light: '#ffbc82', dark: '#8f4007' },
];
