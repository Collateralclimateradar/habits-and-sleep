import { isRTL, L } from '../domain/lang';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

export function useWidth<T extends Element>() {
  const ref = useRef<T>(null);
  const [w, set] = useState(0);
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => set(Math.floor(el.clientWidth)));
    ro.observe(el);
    set(Math.floor(el.clientWidth));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Chart text is laid out left to right, so an Arabic label has to carry its own direction. */
export const label = (s: string) => (isRTL() ? `\u2067${s}\u2069` : s);

export const M = { left: 58, right: 8, top: 10, bottom: 26 };

/**
 * Shared frame: measures itself, finds the nearest mark to the pointer, steps through
 * marks with the arrow keys, and shows one tooltip. Every value is also in the nights table.
 */
export function Chart({ label: name, height, count, x, tip, children, onPick, margin = M }: {
  label: string; height: number; count: number;
  x: (i: number, w: number) => number;
  tip: (i: number) => ComponentChildren;
  children: (w: number, active: number | null) => ComponentChildren;
  onPick?: (i: number) => void;
  margin?: typeof M;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const at = active !== null && active < count ? active : null;
  const nearest = (e: PointerEvent & { currentTarget: SVGSVGElement }) => {
    // In Arabic the whole drawing is mirrored by the stylesheet, so time runs from right to left.
    const box = e.currentTarget.getBoundingClientRect();
    const px = isRTL() ? box.right - e.clientX : e.clientX - box.left;
    let best = 0, gap = Infinity;
    for (let i = 0; i < count; i++) { const d = Math.abs(x(i, w) - px); if (d < gap) { gap = d; best = i; } }
    if (count) setActive(best);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setActive(null);
    if (e.key === 'Enter' && at !== null) return onPick?.(at);
    const d = (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0) * (isRTL() ? -1 : 1);
    if (!d || !count) return;
    e.preventDefault();
    setActive(at === null ? (d > 0 ? 0 : count - 1) : Math.max(0, Math.min(count - 1, at + d)));
  };
  const tx = at === null ? 0 : x(at, w);
  return (
    <div class="chart" ref={ref} style={{ minHeight: `${height}px` }}>
      {w > 0 && (
        <svg
          width={w} height={height} role="group" aria-roledescription="chart" aria-label={`${name}. ${L('Use the left and right arrow keys to read each value.', 'يمكن قراءة كل قيمة بمفتاحي السهمين الأيمن والأيسر.')}`} tabIndex={0}
          onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}
          onBlur={() => setActive(null)} onKeyDown={key} onClick={() => at !== null && onPick?.(at)}
        >
          {at !== null && <line class="crosshair" x1={tx} x2={tx} y1={margin.top} y2={height - margin.bottom} />}
          {children(w, at)}
        </svg>
      )}
      <div class="tip-live" aria-live="polite">
        {at !== null && (
          <div class="tip" style={{ insetInlineStart: `${Math.max(76, Math.min(w - 76, tx))}px` }}>{tip(at)}</div>
        )}
      </div>
    </div>
  );
}
