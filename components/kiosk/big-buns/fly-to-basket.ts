/**
 * Add to basket (approved v4 mockup, M5 spec §5.3): a 30 px peach dot flies
 * from the Add button to the basket pill in 420 ms. X and Y run as two nested
 * WAAPI animations with different curves (Y leads, X trails), so the path
 * bends up and over; scale and shadow peak mid-air. A fixed overlay, so page
 * scroll doesn't offset it. Resolves at once under reduced motion.
 */
export const FLY_MS = 420;
const X_EASE = 'cubic-bezier(.55,0,.8,.45)';
const Y_EASE = 'cubic-bezier(.2,.75,.35,1)';
const LIFT_EASE = 'cubic-bezier(.32,.72,0,1)';

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const centre = (at: Element | DOMRect) => {
  const r = at instanceof Element ? at.getBoundingClientRect() : at;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** `from` may be a rect measured earlier, for a button that has since been replaced. */
export function flyToBasket(from: Element | DOMRect, to: Element): Promise<void> {
  if (prefersReducedMotion() || typeof document.body.animate !== 'function') return Promise.resolve();
  const a = centre(from);
  const b = centre(to);

  const outer = document.createElement('span');
  outer.setAttribute('data-fly', '');
  outer.setAttribute('aria-hidden', 'true');
  outer.style.cssText = 'position:fixed;left:0;top:0;z-index:70;pointer-events:none';
  const inner = document.createElement('i');
  inner.style.display = 'block';
  const dot = document.createElement('b');
  dot.style.cssText =
    'display:block;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:var(--color-peach);border:3px solid var(--color-ink)';
  inner.appendChild(dot);
  outer.appendChild(inner);
  document.body.appendChild(outer);

  const timing = { duration: FLY_MS, fill: 'forwards' as const };
  outer.animate([{ transform: `translateX(${a.x}px)` }, { transform: `translateX(${b.x}px)` }], { ...timing, easing: X_EASE });
  inner.animate([{ transform: `translateY(${a.y}px)` }, { transform: `translateY(${b.y}px)` }], { ...timing, easing: Y_EASE });
  const lift = dot.animate(
    [
      { transform: 'scale(1)', boxShadow: '0 2px 4px rgba(38,48,42,.25)' },
      { transform: 'scale(1.3)', boxShadow: '0 24px 32px rgba(38,48,42,.28)', offset: 0.45 },
      { transform: 'scale(.55)', boxShadow: '0 2px 4px rgba(38,48,42,.25)' },
    ],
    { ...timing, easing: LIFT_EASE },
  );
  return lift.finished.then(
    () => outer.remove(),
    () => outer.remove(),
  );
}

/** The pill's landing pop: scale 1.1 at 40 %, 300 ms, on the back curve. */
export function popBasket(el: Element): void {
  if (prefersReducedMotion() || typeof el.animate !== 'function') return;
  el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: 0.4 }, { transform: 'scale(1)' }], {
    duration: 300,
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  });
}
