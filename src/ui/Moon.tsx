import { dayNumber } from '../domain/dates';
import { T } from '../domain/lang';
import type { ISODate } from '../domain/types';

const MONTH = 29.530588853;
/** Share of the lunar month gone by at the midnight that opens `d`, from the new moon of 6 January 2000, 18:14 UTC. */
export const moonAge = (d: ISODate) => ((((dayNumber(d) - 10962.7597) / MONTH) % 1) + 1) % 1;
const NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing moon', 'Full moon', 'Waning moon', 'Last quarter', 'Waning crescent'];
export const moonName = (d: ISODate) => NAMES[Math.round(moonAge(d) * 8) % 8]!;

/** The moon as it stood on that night, seen from the northern hemisphere. */
export function Moon({ date, size = 46 }: { date: ISODate; size?: number }) {
  const p = moonAge(date), waxing = p < 0.5;
  const k = Math.cos(2 * Math.PI * p), R = 24;
  // The lit side is half the disc, closed by an ellipse that bulges out or in.
  const side = waxing ? 1 : 0, bulge = k > 0 ? 1 - side : side;
  return (
    <svg class="moon" width={size} height={size} viewBox="-26 -26 52 52" role="img" aria-label={T(moonName(date))}>
      <title>{T(moonName(date))}</title>
      <circle r={R} class="moon-dark" />
      <path class="moon-lit" d={`M0 ${-R}A${R} ${R} 0 0 ${side} 0 ${R}A${(R * Math.abs(k)).toFixed(2)} ${R} 0 0 ${bulge} 0 ${-R}Z`} />
    </svg>
  );
}
