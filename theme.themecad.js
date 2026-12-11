// ThemeCAD theme module for Xmas Cookies
// Solve with: node .themecad/themecad.mjs solve theme.themecad.js --strict
export default {
  project: 'Xmas Cookies',

  output: {
    css: 'tokens.css',
    manifest: 'themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['attribute'],
    defaultTheme: 'mainMenu',
    fallback: false,
  },

  pcad: `# Xmas Cookies — 8 Canonical Core Cognotik themes (14 Core UI Tokens)
space oklab
units none deg
gamut srgb

var s1Step       = 0.04   locked
var s2Step       = 0.08   locked
var hoverStep    = -0.06  locked
var accentDH     = 150    locked
var accentC      = 0.13   locked
var accentL      = 0.76   locked
var linkL        = 0.78   locked
var linkC        = 0.13   locked
var statusL      = 0.76   locked
var textL        = 0.94   locked
var mutedL       = 0.74   locked
var borderL      = 0.54   locked
var onBrandL     = 0.16   locked
var onAccentL    = 0.16   locked
var textFloor    = 7      locked
var mutedFloor   = 4.5    locked
var borderFloor  = 3      locked
var onBrandFloor = 4.5    locked

# ---- inputs (mainMenu = default dark) -----------------------------------
point canvas      at #15181f              anchor
point brand       at #52d984              anchor
point readingGray at oklch(90% 0.01 255)  orientation

# ---- derived outputs ----------------------------------------------------
point surface1   at oklch(24% 0.014 260)  derived
point surface2   at oklch(28% 0.014 260)  derived
point text       at oklch(94% 0.01 255)   derived
point textMuted  at oklch(74% 0.01 255)   derived
point border     at oklch(54% 0.01 255)   derived
point brandHover at oklch(74% 0.15 152)   derived
point accent     at oklch(76% 0.13 302)   derived
point onBrand    at oklch(16% 0.015 152)  derived
point onAccent   at oklch(16% 0.015 302)  derived
point link       at oklch(78% 0.13 152)   derived
point success    at oklch(76% 0.14 148)   derived
point warning    at oklch(78% 0.14 74)    derived
point danger     at oklch(74% 0.16 25)    derived

# ---- surfaces -----------------------------------------------------------
dL canvas surface1 = s1Step
dL canvas surface2 = s2Step
lock H canvas surface1 surface2 weight 0.3
lock C canvas surface1 surface2 weight 0.3

# ---- reading family -----------------------------------------------------
lock H readingGray text textMuted border weight 0.3
lock C readingGray text textMuted border weight 0.3
L text      = textL   weight 0.2
L textMuted = mutedL  weight 0.2
L border    = borderL weight 0.2
contrast text canvas      >= textFloor
contrast textMuted canvas >= mutedFloor
contrast border canvas    >= borderFloor

# ---- brand hover & link -------------------------------------------------
dL brand brandHover = hoverStep weight 0.5
lock H brand brandHover weight 0.5
lock C brand brandHover weight 0.2

lock H brand link weight 0.5
C link = linkC weight 0.2
L link = linkL weight 0.2
contrast link canvas >= 4.5

# ---- accent & foregrounds -----------------------------------------------
dH brand accent = accentDH weight 0.5
C accent = accentC weight 0.3
L accent = accentL weight 0.2
contrast accent canvas >= 4.5

lock H brand onBrand weight 0.2
C onBrand = 0.015 weight 0.3
L onBrand = onBrandL weight 0.2
contrast onBrand brand >= onBrandFloor

lock H accent onAccent weight 0.2
C onAccent = 0.015 weight 0.3
L onAccent = onAccentL weight 0.2
contrast onAccent accent >= 4.5

# ---- semantic statuses --------------------------------------------------
L success = statusL weight 0.2
C success = 0.14 weight 0.2
H success = 148 weight 0.5
contrast success canvas >= 4.5

L warning = statusL weight 0.2
C warning = 0.14 weight 0.2
H warning = 74 weight 0.5
contrast warning canvas >= 4.5

L danger = statusL weight 0.2
C danger = 0.16 weight 0.2
H danger = 25 weight 0.5
contrast danger canvas >= 4.5

# ---- 8 Canonical Core Cognotik Themes -----------------------------------
theme mainMenu {
  canvas      at #15181f
  brand       at #52d984
  readingGray at oklch(90% 0.01 255)
}

theme newGame {
  canvas      at #f7f5f0
  brand       at #1e7e43
  readingGray at oklch(28% 0.01 255)
  var s1Step    = -0.03
  var s2Step    = -0.06
  var hoverStep = -0.06
  var accentL   = 0.45
  var linkL     = 0.44
  var statusL   = 0.46
  var textL     = 0.20
  var mutedL    = 0.42
  var borderL   = 0.54
  var onBrandL  = 0.98
  var onAccentL = 0.98
  surface1   at oklch(93% 0.01 85)
  surface2   at oklch(90% 0.01 85)
  text       at oklch(20% 0.01 255)
  textMuted  at oklch(42% 0.01 255)
  border     at oklch(54% 0.01 255)
  brandHover at oklch(48% 0.14 152)
  accent     at oklch(45% 0.13 302)
  onBrand    at oklch(98% 0.015 152)
  onAccent   at oklch(98% 0.015 302)
  link       at oklch(44% 0.13 152)
  success    at oklch(46% 0.14 148)
  warning    at oklch(46% 0.14 74)
  danger     at oklch(46% 0.16 25)
}

theme hardcoreMode {
  canvas      at #000000
  brand       at #00ff66
  readingGray at oklch(100% 0 0)
  var s1Step    = 0.14
  var s2Step    = 0.22
  var textL     = 0.99
  var mutedL    = 0.84
  var borderL   = 0.70
  var onBrandL  = 0.12
  var onAccentL = 0.12
  surface1   at oklch(14% 0 0)
  surface2   at oklch(22% 0 0)
  text       at oklch(99% 0 0)
  textMuted  at oklch(84% 0 0)
  border     at oklch(70% 0 0)
  accent     at oklch(76% 0.14 295)
  onBrand    at oklch(12% 0.015 145)
  onAccent   at oklch(12% 0.015 295)
}

theme synthwave {
  canvas      at #0a0c18
  brand       at #00ffb3
  readingGray at oklch(94% 0.02 260)
  var s1Step    = 0.04
  var s2Step    = 0.08
  var accentDH  = 175
  surface1   at oklch(18% 0.02 270)
  surface2   at oklch(22% 0.02 270)
  brandHover at oklch(80% 0.16 163)
  accent     at oklch(74% 0.15 338)
  onBrand    at oklch(16% 0.015 163)
  onAccent   at oklch(16% 0.015 338)
  link       at oklch(78% 0.13 163)
}

theme hydroZone {
  canvas      at #0f1c29
  brand       at #4fd1ff
  readingGray at oklch(92% 0.015 225)
  surface1   at oklch(25% 0.03 240)
  surface2   at oklch(29% 0.03 240)
  brandHover at oklch(76% 0.13 215)
  accent     at oklch(76% 0.13 5)
  onBrand    at oklch(16% 0.015 215)
  onAccent   at oklch(16% 0.015 5)
  link       at oklch(78% 0.13 215)
}

theme jungleBiome {
  canvas      at #101f17
  brand       at #5ee083
  readingGray at oklch(92% 0.015 150)
  surface1   at oklch(24% 0.025 155)
  surface2   at oklch(28% 0.025 155)
  brandHover at oklch(76% 0.15 148)
  accent     at oklch(76% 0.13 298)
  onBrand    at oklch(16% 0.015 148)
  onAccent   at oklch(16% 0.015 298)
  link       at oklch(78% 0.13 148)
}

theme questLog {
  canvas      at #f4ead8
  brand       at #b8422b
  readingGray at oklch(28% 0.025 55)
  var s1Step    = -0.035
  var s2Step    = -0.07
  var hoverStep = -0.06
  var accentL   = 0.44
  var linkL     = 0.42
  var statusL   = 0.44
  var textL     = 0.22
  var mutedL    = 0.42
  var borderL   = 0.52
  var onBrandL  = 0.98
  var onAccentL = 0.98
  surface1   at oklch(90% 0.02 75)
  surface2   at oklch(86% 0.02 75)
  text       at oklch(22% 0.025 55)
  textMuted  at oklch(42% 0.025 55)
  border     at oklch(52% 0.025 55)
  brandHover at oklch(45% 0.14 30)
  accent     at oklch(44% 0.13 180)
  onBrand    at oklch(98% 0.015 30)
  onAccent   at oklch(98% 0.015 180)
  link       at oklch(42% 0.13 30)
  success    at oklch(44% 0.14 148)
  warning    at oklch(44% 0.14 74)
  danger     at oklch(44% 0.16 25)
}

theme powerUp {
  canvas      at #eef5ec
  brand       at #207d4b
  readingGray at oklch(26% 0.02 150)
  var s1Step    = -0.035
  var s2Step    = -0.07
  var hoverStep = -0.06
  var accentL   = 0.45
  var linkL     = 0.42
  var statusL   = 0.45
  var textL     = 0.20
  var mutedL    = 0.42
  var borderL   = 0.54
  var onBrandL  = 0.98
  var onAccentL = 0.98
  surface1   at oklch(92% 0.015 145)
  surface2   at oklch(88% 0.015 145)
  text       at oklch(20% 0.02 150)
  textMuted  at oklch(42% 0.02 150)
  border     at oklch(54% 0.02 150)
  brandHover at oklch(47% 0.13 155)
  accent     at oklch(45% 0.13 305)
  onBrand    at oklch(98% 0.015 155)
  onAccent   at oklch(98% 0.015 305)
  link       at oklch(42% 0.13 155)
  success    at oklch(45% 0.14 148)
  warning    at oklch(45% 0.14 74)
  danger     at oklch(45% 0.16 25)
}

solver gauss-newton iterations 200 tolerance 1e-6`,
};
