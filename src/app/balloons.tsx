// 風船の束と空飛ぶ家（オリジナル図案）
const COLORS = ["#d9584c", "#f2c14b", "#4f9ccb", "#ec97ad", "#6fb897", "#9d84c9", "#ee9a4d"];
// [x, y, 半径]
const BALLOONS = [
  [50, 10, 8], [33, 16, 7.5], [67, 16, 7.5], [20, 28, 7], [42, 25, 8], [58, 25, 8], [80, 28, 7],
  [28, 40, 7.5], [50, 37, 8], [72, 40, 7.5], [38, 50, 7], [62, 50, 7], [15, 45, 6], [85, 45, 6],
];

export function Balloons({ className, house = false }: { className?: string; house?: boolean }) {
  const knot = house ? 104 : 96;
  return (
    <svg viewBox={`0 0 100 ${house ? 160 : 100}`} className={className} aria-hidden>
      {BALLOONS.map(([x, y, r], i) => (
        <path key={`s${i}`} d={`M${x} ${y + r} Q${(x + 50) / 2 + (x < 50 ? 4 : -4)} ${(y + knot) / 2 + 10} 50 ${knot}`}
          stroke="#85705c" strokeWidth="0.4" fill="none" />
      ))}
      {BALLOONS.map(([x, y, r], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx={r} ry={r * 1.18} fill={COLORS[i % COLORS.length]} />
          <path d={`M${x - 1} ${y + r * 1.18} l1 1.6 l1 -1.6z`} fill={COLORS[i % COLORS.length]} />
          <ellipse cx={x - r * 0.35} cy={y - r * 0.45} rx={r * 0.22} ry={r * 0.36} fill="#fff9" />
        </g>
      ))}
      {house && (
        <g strokeLinejoin="round">
          {/* 煙突 */}
          <rect x="60" y="100" width="5" height="12" fill="#a0634c" />
          {/* 屋根 */}
          <path d="M25 122 L50 104 L75 122 Z" fill="#d9584c" stroke="#3a2a1f" strokeWidth="0.6" />
          <path d="M31 118 L69 118 M36 114 L64 114 M42 110 L58 110" stroke="#b5463c" strokeWidth="0.6" />
          {/* 壁（上下で色違いの板張り） */}
          <rect x="29" y="121" width="42" height="13" fill="#4f9ccb" stroke="#3a2a1f" strokeWidth="0.6" />
          <rect x="29" y="134" width="42" height="15" fill="#ec97ad" stroke="#3a2a1f" strokeWidth="0.6" />
          <path d="M29 125 H71 M29 129 H71 M29 138 H71 M29 142 H71 M29 146 H71" stroke="#3a2a1f22" strokeWidth="0.5" />
          {/* 窓 */}
          <rect x="44" y="123" width="12" height="8" rx="1" fill="#fffaf0" stroke="#3a2a1f" strokeWidth="0.6" />
          <path d="M50 123 V131" stroke="#3a2a1f" strokeWidth="0.5" />
          <rect x="33" y="137" width="8" height="7" fill="#fffaf0" stroke="#3a2a1f" strokeWidth="0.6" />
          {/* 玄関とポーチ */}
          <rect x="56" y="137" width="8" height="12" fill="#4f9fa2" stroke="#3a2a1f" strokeWidth="0.6" />
          <circle cx="62" cy="143.5" r="0.7" fill="#f2c14b" />
          <path d="M52 136 H68 L66 133 H54 Z" fill="#f2c14b" stroke="#3a2a1f" strokeWidth="0.5" />
          <rect x="27" y="149" width="46" height="2.5" fill="#a0634c" />
        </g>
      )}
    </svg>
  );
}
