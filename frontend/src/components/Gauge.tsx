import { pln, short } from "../format";

interface Props { low: number; price: number; high: number; asking?: number }

/** Price range drawn as a dial: blue is cheaper than usual, navy is typical, red is above. */
export default function Gauge({ low, price, high, asking }: Props) {
  const pad = (high - low) * 0.6 || price * 0.15;
  const min = Math.max(0, Math.min(low, asking ?? low) - pad);
  const max = Math.max(high, asking ?? high) + pad;
  const turn = (value: number) => (value - min) / (max - min);
  const point = (t: number, r: number) => [200 - r * Math.cos(Math.PI * t), 200 - r * Math.sin(Math.PI * t)];
  const arc = (from: number, to: number, r: number) =>
    `M ${point(from, r)} A ${r} ${r} 0 0 1 ${point(to, r)}`;

  return (
    <svg viewBox="-20 0 440 232" className="w-full" role="img"
      aria-label={`Estimate ${pln(price)}, typical range ${pln(low)} to ${pln(high)}${asking ? `, asking price ${pln(asking)}` : ""}`}>
      {Array.from({ length: 41 }, (_, i) => (
        <path key={i} d={`M ${point(i / 40, i % 5 ? 184 : 178)} L ${point(i / 40, 192)}`} stroke="#0d1530" strokeWidth={i % 5 ? 1.5 : 3} />
      ))}
      <path d={arc(0, turn(low), 154)} stroke="#2346f5" strokeWidth="34" fill="none" />
      <path d={arc(turn(low), turn(high), 154)} stroke="#0d1530" strokeWidth="34" fill="none" />
      <path d={arc(turn(high), 1, 154)} stroke="#e00a17" strokeWidth="34" fill="none" />
      <g transform={`rotate(${turn(price) * 180} 200 200)`}>
        <path d="M 200 192 L 54 200 L 200 208 Z" fill="#0d1530" />
      </g>
      <circle cx="200" cy="200" r="17" fill="#0d1530" />
      <circle cx="200" cy="200" r="6" fill="#e00a17" />
      {asking && (
        <g transform={`rotate(${turn(asking) * 180} 200 200)`}>
          <path d="M 42 200 L 8 184 L 8 216 Z" fill="#e00a17" stroke="#f4f0e6" strokeWidth="3" />
        </g>
      )}
      {[low, high].map((value, i) => {
        const [x, y] = point(turn(value), 116);
        return <text key={i} x={x} y={y} textAnchor="middle" fontSize="18" fontWeight="800" fill="#0d1530">{short(value)}</text>;
      })}
    </svg>
  );
}
