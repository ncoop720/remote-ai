import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyboardArea } from './viewport.ts';

// Readings logged from a real iPhone (iOS 27.2, added to the Home Screen) while typing.
const layoutHeight = 873;
const view = { typing: true, expectKeyboard: true, scale: 1, height: 873, offsetTop: 0, layoutHeight, remembered: 517 };

test('a sane report of the keyboard is used as it is', () => {
  // Keyboard up, page slid up 356.
  assert.deepEqual(keyboardArea({ ...view, height: 517, offsetTop: 356 }), { height: 517, top: 356, reported: true });
  // Keyboard up, page not slid.
  assert.deepEqual(keyboardArea({ ...view, height: 544 }), { height: 544, top: 0, reported: true });
  // The page drawn 932 tall: the same visible height.
  assert.deepEqual(keyboardArea({ ...view, height: 517, offsetTop: 415, layoutHeight: 932 }), { height: 517, top: 415, reported: true });
});

test('with the keyboard up but nothing sane reported, the remembered height is used', () => {
  const remembered = { height: 517, top: 0, reported: false };
  // No change reported at all.
  assert.deepEqual(keyboardArea(view), remembered);
  // Nonsense.
  assert.deepEqual(keyboardArea({ ...view, height: -33554432 }), remembered);
  // 0 for a moment as the box gets focus.
  assert.deepEqual(keyboardArea({ ...view, height: 0 }), remembered);
  // Taller than the page.
  assert.deepEqual(keyboardArea({ ...view, height: 932 }), remembered);
  // Never reported sanely yet: a little over half the page.
  assert.deepEqual(keyboardArea({ ...view, remembered: null }), { height: 480, top: 0, reported: false });
});

test('with nothing focused the page fills the screen, whatever the phone reports', () => {
  // The visible area stuck small after the app switcher or the keyboard closing.
  assert.equal(keyboardArea({ ...view, typing: false, expectKeyboard: false, height: 216 }), null);
  assert.equal(keyboardArea({ ...view, typing: false, expectKeyboard: false, height: 517, offsetTop: 356 }), null);
});

test('a box focused without a tap, or not on an iPhone, is fitted only to a sane report', () => {
  const noTap = { ...view, expectKeyboard: false };
  assert.equal(keyboardArea(noTap), null);
  assert.equal(keyboardArea({ ...noTap, height: -33554432 }), null);
  // A hardware keyboard's small bar.
  assert.equal(keyboardArea({ ...noTap, height: layoutHeight - 60 }), null);
  assert.deepEqual(keyboardArea({ ...noTap, height: 544 }), { height: 544, top: 0, reported: true });
});

test('pinch-zoomed, nothing is fitted', () => {
  assert.equal(keyboardArea({ ...view, scale: 2, height: 436 }), null);
});
