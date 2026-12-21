/**
 * Keep the dashboard on the part of the screen the keyboard leaves showing.
 *
 * Android shrinks the page for the on-screen keyboard (interactive-widget=resizes-content in
 * index.html). iPhones and iPads don't: the page keeps its full height under the keyboard and is
 * slid up to show the box being typed in, and not always far enough, so the message box can sit
 * behind the keyboard. So the layouts take their height and position from the visible area
 * (--visible-height and --visible-top), which the keyboard does shrink everywhere. While the
 * keyboard covers the bottom of the screen, <html> has data-keyboard, as the space kept clear
 * for the iPhone's home bar is then just a gap above the keyboard.
 */
export function followVisibleArea(): void {
  const view = window.visualViewport;
  if (!view) return;
  const html = document.documentElement;
  const update = () => {
    // Zoomed in with two fingers, the visible area is a window onto the page, not its size.
    const zoomed = Math.abs(view.scale - 1) > 0.01;
    if (zoomed) {
      html.style.removeProperty('--visible-height');
      html.style.removeProperty('--visible-top');
    } else {
      html.style.setProperty('--visible-height', `${view.height}px`);
      html.style.setProperty('--visible-top', `${view.offsetTop}px`);
    }
    html.toggleAttribute('data-keyboard', !zoomed && html.clientHeight - view.height > 80);
  };
  view.addEventListener('resize', update);
  view.addEventListener('scroll', update);
  update();
}
