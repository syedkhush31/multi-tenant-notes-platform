// Logo mark: a sheet of notebook paper with its red margin line. Same drawing as public/favicon.svg.
export default function Logo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="logo-mark">
      <rect width="24" height="24" rx="7" fill="var(--accent)" />
      <path d="M8 4v16" stroke="#FF9A8D" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 8.5h6M12 12.5h6M12 16.5h3.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
