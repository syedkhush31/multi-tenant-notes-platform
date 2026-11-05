// Logo mark: an "M" built from straight strokes inside a small emerald square.
// Drawn with SVG so it stays sharp at any size. No gradients, no glow.
export default function Logo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="logo-mark">
      <rect width="24" height="24" rx="6" fill="var(--accent)" />
      <path d="M6.5 17.5V7h2.2l3.3 5.2L15.3 7h2.2v10.5h-2.1v-6.3l-2.5 3.9h-1.8L8.6 11.2v6.3z" fill="#03261A" />
    </svg>
  );
}
