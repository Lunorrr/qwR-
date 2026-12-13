import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME_SETTINGS,
  LIGHT_THEME_PRESETS,
  THEME_PRESETS,
  buildThemeCssVariables,
  computeContrastForeground,
  getPresetThemeSettings,
  normalizeHexColor,
  normalizeThemeSettings,
} from './themes';

test('theme presets cover all curated themes with valid hex colors', () => {
  assert.equal(THEME_PRESETS.length, 5);
  assert.equal(LIGHT_THEME_PRESETS.length, 3);
  assert.equal(DEFAULT_THEME_SETTINGS.presetId, 'arctic-frost');
  for (const preset of [...THEME_PRESETS, ...LIGHT_THEME_PRESETS]) {
    assert.match(preset.bgColor, /^#[0-9a-f]{6}$/i);
    assert.match(preset.surfaceColor, /^#[0-9a-f]{6}$/i);
    assert.match(preset.accentColor, /^#[0-9a-f]{6}$/i);
  }
});

test('normalizeHexColor and computeContrastForeground handle short hex and WCAG contrast', () => {
  assert.equal(normalizeHexColor('#fff', '#000000'), '#ffffff');
  assert.equal(normalizeHexColor('invalid', '#040406'), '#040406');
  assert.equal(computeContrastForeground('#38bdf8'), '#031326');
  assert.equal(computeContrastForeground('#e11d48'), '#ffffff');
});

test('buildThemeCssVariables generates full variable map and normalizeThemeSettings falls back safely', () => {
  const crimson = getPresetThemeSettings('crimson-noir');
  const vars = buildThemeCssVariables(crimson);
  assert.equal(vars['--lux-bg'], '#060304');
  assert.equal(vars['--lux-accent'], '#f43f5e');
  assert.equal(vars['--lux-accent-fg'], '#ffffff');
  assert.equal(vars['--lux-text'], '#f8faff');
  assert.equal(vars['--lux-card-radius'], '16px');
  assert.ok(vars['--lux-glow'].startsWith('rgba('));

  const light = getPresetThemeSettings('alabaster-quartz', { cornerStyle: 'pill' });
  const lightVars = buildThemeCssVariables(light);
  assert.equal(light.mode, 'light');
  assert.equal(lightVars['--lux-text'], '#111322');
  assert.equal(lightVars['--lux-card-radius'], '26px');

  const clamped = normalizeThemeSettings({
    mode: 'light',
    glassIntensity: 'ultra',
    visualizerMode: 'radial',
    visualizerSensitivity: 99,
    pixelCatEnabled: false,
    pixelCatPace: 'chill',
    pixelCatSize: 'lg',
    pixelCatIdleStyle: 'loaf',
    waveStyle: 'neon-ribbon',
    waveSpeed: 'lively',
    showConstellation: false,
    showBokehSparks: true,
    cornerStyle: 'sharp',
  });
  assert.equal(clamped.mode, 'light');
  assert.equal(clamped.glassIntensity, 'ultra');
  assert.equal(clamped.visualizerMode, 'radial');
  assert.equal(clamped.visualizerSensitivity, DEFAULT_THEME_SETTINGS.visualizerSensitivity);
  assert.equal(clamped.pixelCatEnabled, false);
  assert.equal(clamped.pixelCatPace, 'chill');
  assert.equal(clamped.pixelCatSize, 'lg');
  assert.equal(clamped.pixelCatIdleStyle, 'loaf');
  assert.equal(clamped.waveStyle, 'neon-ribbon');
  assert.equal(clamped.waveSpeed, 'lively');
  assert.equal(clamped.showConstellation, false);
  assert.equal(clamped.showBokehSparks, true);
  assert.equal(clamped.cornerStyle, 'sharp');

  assert.deepEqual(normalizeThemeSettings(null), DEFAULT_THEME_SETTINGS);
});
