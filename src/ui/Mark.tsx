/** One stitched patch, half day and half night. */
export function Mark({ size = 34 }: { size?: number }) {
  return (
    <svg class="mark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <clipPath id="mark-patch"><rect width="48" height="48" rx="13" /></clipPath>
      <g clip-path="url(#mark-patch)"><path d="M0 0H48V48H0Z" fill="#f0b03a" /><path d="M48 0V48H0Z" fill="#1d3354" /></g>
      <circle cx="17" cy="17" r="6" fill="#1d3354" />
      <path d="M36.500 32.500a7 7 0 1 1-8-8 5.600 5.600 0 0 0 8 8Z" fill="#f4f8fc" />
      <rect x="4.500" y="4.500" width="39" height="39" rx="9" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.400" stroke-dasharray="3.400 2.600" />
    </svg>
  );
}
