import type { Valuation } from "../api";
import { pln } from "../format";

export default function Explanation({ explanation }: { explanation: Valuation["explanation"] }) {
  const max = Math.max(...explanation.factors.map((f) => Math.abs(f.effect_pct)), 1);
  return (
    <>
      <p className="mb-5 max-w-prose text-muted">
        The model starts from {pln(explanation.starting_price)} and each feature raises or lowers it by a percentage.
        This describes how the model reasons, not what causes prices.
      </p>
      <ul className="space-y-2">
        {explanation.factors.map((f) => {
          const up = f.effect_pct >= 0;
          const width = (Math.abs(f.effect_pct) / max) * 50;
          return (
            <li key={f.name} className="grid grid-cols-[7.5rem_1fr_5rem] items-center gap-3">
              <span className="font-bold">{f.name}</span>
              <span className="relative h-7">
                <span className="absolute inset-y-[-4px] left-1/2 w-0.5 bg-ink" />
                <span className={`absolute inset-y-0 ${up ? "bg-ink" : "bg-red"}`}
                  style={{ left: up ? "50%" : `${50 - width}%`, width: `${width}%` }} />
              </span>
              <span className={`num text-right text-lg ${up ? "" : "text-red"}`}>{up ? "+" : "−"}{Math.abs(f.effect_pct).toFixed(1)}%</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
