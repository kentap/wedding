// 風船の束（オリジナル図案）
const COLORS = ["#e8665a", "#f5c84c", "#5aa9d6", "#f19cb2", "#7cc4a4", "#a68bd1", "#f29e4c"];
const BALLOONS = [
  [30, 22], [48, 14], [66, 22], [22, 40], [40, 34], [58, 34], [76, 40], [32, 54], [50, 48], [68, 54],
];

export function Balloons({ className, house = false }: { className?: string; house?: boolean }) {
  return (
    <svg viewBox={`0 0 100 ${house ? 150 : 100}`} className={className} aria-hidden>
      {BALLOONS.map(([x, y], i) => (
        <path key={`s${i}`} d={`M${x} ${y + 9} Q${(x + 50) / 2} ${y + 40} 50 ${house ? 100 : 96}`} stroke="#8a7b6c" strokeWidth="0.5" fill="none" />
      ))}
      {BALLOONS.map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="8" ry="9.5" fill={COLORS[i % COLORS.length]} />
          <ellipse cx={x - 2.5} cy={y - 3.5} rx="1.8" ry="2.6" fill="#fff8" />
        </g>
      ))}
      {house && (
        <g>
          <path d="M30 116 L50 100 L70 116 Z" fill="#c8594f" />
          <rect x="33" y="115" width="34" height="26" fill="#f19cb2" />
          <rect x="33" y="115" width="34" height="8" fill="#5aa9d6" />
          <rect x="38" y="125" width="8" height="8" fill="#fffaf0" stroke="#4f9fa2" strokeWidth="1.2" />
          <rect x="54" y="126" width="8" height="15" fill="#4f9fa2" />
          <rect x="58" y="98" width="5" height="10" fill="#8a7b6c" />
        </g>
      )}
    </svg>
  );
}
