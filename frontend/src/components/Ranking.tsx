import type { Group } from "../api";
import { label, num, pln } from "../format";

export default function Ranking({ groups, columns = "" }: { groups: Group[]; columns?: string }) {
  const max = Math.max(...groups.map((g) => g.median_price), 1);
  if (groups.length === 0) return <p>No group has at least 20 listings.</p>;
  return (
    <ul className={columns || "space-y-3"}>
      {[...groups].sort((a, b) => b.median_price - a.median_price).map((g, i) => (
        <li key={g.name} className={columns ? "mb-3 break-inside-avoid" : ""}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-bold">{label(g.name)} <span className="text-sm font-normal text-muted">{num(g.count)} listings</span></span>
            <span className="num text-lg">{pln(g.median_price)}</span>
          </div>
          <div className={`mt-1 h-3 ${i === 0 ? "bg-red" : "bg-ink"}`} style={{ width: `${(g.median_price / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}
