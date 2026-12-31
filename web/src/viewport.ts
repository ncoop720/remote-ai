/**
 * Keep the message box above the on-screen keyboard on an iPhone.
 *
 * Android shrinks the page for the keyboard (interactive-widget=resizes-content in index.html).
 * iPhones and iPads don't: the page keeps its full height under the keyboard. While the keyboard is
 * up, the layouts are fitted to the part of the screen it leaves showing instead (--visible-height
 * and --visible-top, applied by styles.css while <html> has data-keyboard and a box has focus).
 * That also drops the space kept for the iPhone's home bar, which is then just a gap above it.
 *
 * Where that part is comes from visualViewport, and what an iPhone reports there was logged from a
 * real phone (iOS 27.2, added to the Home Screen) to see what to trust. With the keyboard up it
 * mostly reports a visible height of 517 or 544, the same whether the page is 873 or 932 tall. But
 * for stretches it reports no change at all (873 with the keyboard up), or nonsense (-33554432), or
 * 0 for a moment as a box gets focus. And with no box focused it can report a small area long after
 * the keyboard has gone. So:
 * - A report is used only while a box has focus, and only if it is sane: a keyboard taller than
 *   150px and shorter than three quarters of the layout.
 * - The visible height of each sane report is remembered (localStorage), and when a box got focus
 *   from a tap on an iPhone (the keyboard always opens then, as nothing here focuses a box by
 *   itself) and the phone reports nothing sane, the layouts are fitted to the remembered height.
 * - While a box has focus the size is read again every 150ms, not only when the phone reports a
 *   change, as the reports can come late or not at all.
 *
 * On a phone, what was read is also sent to the server's log a few times each time a box gets
 * focus, so a keyboard problem can be looked up rather than guessed at.
 */

const TYPING = 'input, textarea, [contenteditable]';
const REMEMBERED = 'ra-keyboard-visible-height';

export interface View {
  /** A box that takes typing has focus. */
  typing: boolean;
  /** That box got focus from a tap on an iPhone, so the keyboard is up whatever is reported. */
  expectKeyboard: boolean;
  /** visualViewport: pinch zoom, height and offset from the top of the screen. */
  scale: number;
  height: number;
  offsetTop: number;
  /** The height the layouts are drawn at when not fitted (100dvh). */
  layoutHeight: number;
  /** The visible height last reported sanely with the keyboard up, if ever. */
  remembered: number | null;
}

export interface Area {
  height: number;
  top: number;
  /** From the phone's report, rather than remembered. */
  reported: boolean;
}

/** The phone's report shows a keyboard of a believable size. */
export function saneKeyboard(v: Pick<View, 'height' | 'layoutHeight'>): boolean {
  const covered = v.layoutHeight - v.height;
  return Number.isFinite(v.height) && v.height > 0 && covered > 150 && covered < v.layoutHeight * 0.75;
}

/** The area to fit the layouts to while the keyboard is up, or null to fill the screen as usual. */
export function keyboardArea(v: View): Area | null {
  // No keyboard without a focused box, whatever the phone last reported.
  if (!v.typing) return null;
  // Pinch-zoomed, the visible area is a window onto the page, not its size.
  if (Math.abs(v.scale - 1) > 0.01) return null;
  if (saneKeyboard(v)) return { height: v.height, top: v.offsetTop, reported: true };
  // Nothing sane reported. If the keyboard is up anyway, fit to what it left showing last time.
  if (!v.expectKeyboard) return null;
  const height = v.remembered ?? Math.round(v.layoutHeight * 0.55);
  return { height: Math.min(height, v.layoutHeight), top: 0, reported: false };
}

export function followVisibleArea(): void {
  const view = window.visualViewport;
  if (!view) return;
  const html = document.documentElement;
  const phone = window.matchMedia('(pointer: coarse)').matches;
  const iPhone = /iPhone/.test(navigator.userAgent);

  // As tall as the layouts are when not fitted.
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100dvh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);

  let remembered: number | null = Number(localStorage.getItem(REMEMBERED)) || null;
  let lastTouch = 0;
  let expectKeyboard = false;
  let applied = '';
  let timer = 0;
  let reports = 0;

  const read = (): View => ({
    typing: document.activeElement?.matches(TYPING) ?? false,
    expectKeyboard,
    scale: view.scale,
    height: view.height,
    offsetTop: view.offsetTop,
    layoutHeight: probe.getBoundingClientRect().height,
    remembered,
  });

  const report = (why: string, area?: Area | null) => {
    if (!phone || reports >= 8) return;
    reports++;
    const v = read();
    const body = {
      why,
      ...v,
      innerHeight: window.innerHeight,
      clientHeight: html.clientHeight,
      fitted: applied !== '',
      area: area ?? keyboardArea(v),
      focus: document.activeElement?.tagName ?? null,
      standalone: window.matchMedia('(display-mode: standalone)').matches,
      userAgent: navigator.userAgent,
    };
    fetch('/api/client/viewport', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(
      () => undefined,
    );
  };

  const update = () => {
    const v = read();
    const area = keyboardArea(v);
    if (area?.reported && Math.round(area.height) !== remembered) {
      remembered = Math.round(area.height);
      localStorage.setItem(REMEMBERED, String(remembered));
    }
    const next = area ? `${area.height} ${area.top}` : '';
    if (next !== applied) {
      const wasFitted = applied !== '';
      applied = next;
      if (area) {
        html.style.setProperty('--visible-height', `${area.height}px`);
        html.style.setProperty('--visible-top', `${area.top}px`);
      } else {
        html.style.removeProperty('--visible-height');
        html.style.removeProperty('--visible-top');
      }
      html.toggleAttribute('data-keyboard', area !== null);
      if (v.typing && wasFitted !== (area !== null)) report(area ? 'fitted' : 'unfitted', area);
    }
    if (v.typing && !timer) {
      timer = window.setInterval(update, 150);
    } else if (!v.typing && timer) {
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
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') lastTouch = Date.now();
    },
    true,
  );
  document.addEventListener('focusin', () => {
    // A box focused by a tap (the terminal focuses its own after one) opens the keyboard.
    expectKeyboard = iPhone && Date.now() - lastTouch < 1000;
    reports = 0;
    soon();
    // Once the keyboard has had time to open.
    setTimeout(() => {
      if (read().typing) report('focused 1s');
    }, 1000);
  });
  document.addEventListener('focusout', () => {
    expectKeyboard = false;
    soon();
  });
  update();
}
