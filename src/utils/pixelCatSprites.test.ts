import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PIXEL_CAT_FRAME_COUNT,
  PIXEL_CAT_FRAMES,
  PIXEL_CAT_GRID_SIZE,
  PURPLE_BLACK_CAT_PALETTE,
  createInitialPixelCatState,
  getPaceMaxSpeed,
  stepPixelCatState,
} from './pixelCatSprites';

test('pixel cat sprite atlas contains 30 hand-crafted 32x32 frames with purple & black palette', () => {
  assert.equal(PIXEL_CAT_FRAME_COUNT, 30);
  assert.equal(PIXEL_CAT_FRAMES.length, 30);

  const usedChars = new Set<string>();
  for (let idx = 0; idx < PIXEL_CAT_FRAMES.length; idx++) {
    const frame = PIXEL_CAT_FRAMES[idx];
    assert.equal(frame.length, PIXEL_CAT_GRID_SIZE, `Frame ${idx} row count`);
    for (const row of frame) {
      assert.equal(row.length, PIXEL_CAT_GRID_SIZE, `Frame ${idx} column width`);
      for (const ch of row) {
        if (ch !== '.') usedChars.add(ch);
      }
    }
  }

  for (const key of Object.keys(PURPLE_BLACK_CAT_PALETTE)) {
    assert.ok(usedChars.has(key), `Palette key "${key}" should appear in sprite frames`);
  }
});

test('stepPixelCatState moves at an unhurried pace toward target and idles smoothly near target', () => {
  assert.ok(getPaceMaxSpeed('chill') < getPaceMaxSpeed('classic'));
  assert.ok(getPaceMaxSpeed('classic') < getPaceMaxSpeed('brisk'));
  assert.ok(getPaceMaxSpeed('classic') <= 160);

  let state = createInitialPixelCatState(100, 100);
  // Move toward distant right target over 1 second in 60Hz ticks
  for (let i = 0; i < 60; i++) {
    state = stepPixelCatState(state, { x: 420, y: 100 }, 1 / 60, { pace: 'classic' });
  }

  assert.ok(state.x > 160 && state.x < 300, `Expected unhurried movement, got x=${state.x}`);
  assert.equal(state.direction, 'east');
  assert.equal(state.behavior, 'walk-east');
  assert.ok(state.frameIndex >= 18 && state.frameIndex <= 21);

  // When resting right near pointer, cat settles into idle cycles (stand/blink/ear/groom/sit)
  let rest = createInitialPixelCatState(300, 300);
  const seenBehaviors = new Set<string>();
  for (let sec = 0; sec < 8; sec++) {
    rest = stepPixelCatState(rest, { x: 282, y: 282 }, 0.05, { idleStyle: 'playful' });
    rest.idleSeconds += 0.95;
    seenBehaviors.add(rest.behavior);
  }
  assert.ok(seenBehaviors.size >= 3, 'Expected multiple idle behaviors over time');
});
