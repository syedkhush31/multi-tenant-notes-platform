// Small round avatar with the author's initials (neutral colours, no rainbow).
import { initials } from '../utils/format.js';

export default function Avatar({ name, size = 22 }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} title={name} aria-label={name}>
      {initials(name)}
    </span>
  );
}
