import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyboardArea } from './viewport.ts';

// The layouts are drawn 932px tall (100dvh) on this phone.
const layoutHeight = 932;
const view = { typing: true, scale: 1, height: 500, offsetTop: 0, layoutHeight };

test('while typing with the keyboard up, the layouts fit the visible area', () => {
  assert.deepEqual(keyboardArea(view), { height: 500, top: 0 });
  assert.deepEqual(keyboardArea({ ...view, offsetTop: 120 }), { height: 500, top: 120 });
});

test('with nothing focused the page fills the screen, even if the phone reports a small area', () => {
  // The visible area stuck small after the app switcher or the keyboard closing.
  assert.equal(keyboardArea({ ...view, typing: false, height: 216 }), null);
  assert.equal(keyboardArea({ ...view, typing: false, height: 500, offsetTop: 120 }), null);
});

test('a box with focus but no keyboard reported leaves the page as it was', () => {
  // The keyboard opening went unreported: no worse than without any fitting.
  assert.equal(keyboardArea({ ...view, height: layoutHeight }), null);
  // A hardware keyboard, or only a small bar at the bottom.
  assert.equal(keyboardArea({ ...view, height: layoutHeight - 50 }), null);
});

test('if the layouts were drawn short too, there is nothing to fit', () => {
  // 100dvh shrank with the keyboard: the layouts already end above it.
  assert.equal(keyboardArea({ ...view, layoutHeight: 520 }), null);
});

test('pinch-zoomed, the visible area is not used', () => {
  assert.equal(keyboardArea({ ...view, scale: 2, height: 466 }), null);
});
