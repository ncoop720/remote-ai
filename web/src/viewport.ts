/**
 * Keep the message box above the on-screen keyboard on an iPhone.
 *
 * Android shrinks the page for the keyboard (interactive-widget=resizes-content in index.html).
 * iPhones and iPads don't: the page keeps its full height under the keyboard and is slid up to show
 * the box being typed in, and not always far enough, so the message box can sit behind it. While
 * the keyboard is up, the layouts are fitted to the visible area instead (--visible-height and
 * --visible-top, applied by styles.css while <html> has data-keyboard and a box has focus). That
 * also drops the space kept for the iPhone's home bar, which is then just a gap above the keyboard.
 *
 * An iPhone's report of the visible area (visualViewport) is unreliable, more so in an app added to
 * the Home Screen: it can stay small after the keyboard closes or the app comes back from the app
 * switcher, and the keyboard opening can go unreported, or be reported before the size changes. So
 * the visible area is used only while a box has focus and it shows a keyboard; otherwise the page
 * fills the screen as usual. While a box has focus the size is read again every 150ms, not only
 * when the phone reports a change. A wrong report can then at worst leave the page as it was
 * before any of this, never squeeze it into part of the screen.
 */

const TYPING = 'input, textarea, [contenteditable]';

export interface View {
  /** A box that takes typing has focus. */
  typing: boolean;
  /** visualViewport: pinch zoom, height and offset from the top of the screen. */
  scale: number;
  height: number;
  offsetTop: number;
  /** The page's full height. */
  screenHeight: number;
}

/** The area to fit the layouts to while the keyboard is up, or null to fill the screen as usual. */
export function keyboardArea(v: View): { height: number; top: number } | null {
  // No keyboard without a focused box, whatever the phone last reported.
  if (!v.typing) return null;
  // Pinch-zoomed, the visible area is a window onto the page, not its size.
  if (Math.abs(v.scale - 1) > 0.01) return null;
  // A box has focus but no keyboard covers the screen (or one wasn't reported yet).
  if (v.screenHeight - v.height <= 80) return null;
  return { height: v.height, top: v.offsetTop };
}

export function followVisibleArea(): void {
  const view = window.visualViewport;
  if (!view) return;
  const html = document.documentElement;
  let applied = '';
  let timer = 0;

  const update = () => {
    const typing = document.activeElement?.matches(TYPING) ?? false;
    const area = keyboardArea({ typing, scale: view.scale, height: view.height, offsetTop: view.offsetTop, screenHeight: html.clientHeight });
    const next = area ? `${area.height} ${area.top}` : '';
    if (next !== applied) {
      applied = next;
      if (area) {
        html.style.setProperty('--visible-height', `${area.height}px`);
        html.style.setProperty('--visible-top', `${area.top}px`);
      } else {
        html.style.removeProperty('--visible-height');
        html.style.removeProperty('--visible-top');
      }
      html.toggleAttribute('data-keyboard', area !== null);
    }
    if (typing && !timer) {
      timer = window.setInterval(update, 150);
    } else if (!typing && timer) {
      window.clearInterval(timer);
      timer = 0;
    }
  };

  // The phone can report a resize before the size has changed: read it on the next frame.
  const soon = () => requestAnimationFrame(update);
  view.addEventListener('resize', soon);
  view.addEventListener('scroll', soon);
  window.addEventListener('resize', soon);
  window.addEventListener('pageshow', soon);
  document.addEventListener('visibilitychange', soon);
  document.addEventListener('focusin', soon);
  document.addEventListener('focusout', soon);
  update();
}
