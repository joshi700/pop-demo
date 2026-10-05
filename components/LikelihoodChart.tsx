import { TIMELINE } from "@/lib/pop";

/** Predicted-approval line for the days revealed so far, with the merchant's threshold. */
export default function LikelihoodChart({ day, threshold }: { day: number; threshold: number }) {
  const W = 520;
  const H = 180;
  const pad = { l: 34, r: 12, t: 12, b: 26 };
  const x = (d: number) => pad.l + (d / (TIMELINE.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
  const pts = TIMELINE.slice(0, day + 1);
  const line = pts.map((p) => `${x(p.day)},${y(p.likelihood)}`).join(" ");
  const area = pts.length > 1 ? `${x(0)},${y(0)} ${line} ${x(pts[pts.length - 1].day)},${y(0)}` : "";
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Predicted approval by day">
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#e7e5e4" />
          <text x={pad.l - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#a8a29e">
            {v}%
          </text>
        </g>
      ))}
      {TIMELINE.map((p) => (
        <text key={p.day} x={x(p.day)} y={H - 8} textAnchor="middle" fontSize="10" fill="#a8a29e">
          {p.day === 0 ? "Decline" : `Day ${p.day}`}
        </text>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={y(threshold)} y2={y(threshold)} stroke="#0f766e" strokeDasharray="5 4" />
      <text x={pad.l + 4} y={y(threshold) - 5} textAnchor="start" fontSize="10" fill="#0f766e" fontWeight="600">
        Notify at {threshold}%
      </text>
      {area && <polygon points={area} fill="#14b8a6" opacity="0.12" />}
      <polyline points={line} fill="none" stroke="#0d9488" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p) => (
        <circle key={p.day} cx={x(p.day)} cy={y(p.likelihood)} r="3.5" fill="#fff" stroke="#0d9488" strokeWidth="2" />
      ))}
      {last && (
        <text x={x(last.day)} y={y(last.likelihood) - 9} textAnchor="middle" fontSize="11" fontWeight="700" fill="#134e4a">
          {last.likelihood}%
        </text>
      )}
    </svg>
  );
}
