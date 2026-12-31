import { useEffect, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { request, type AgePoint } from "../api";
import { label, pln, short } from "../format";
import { AXIS, COLORS, GRID, TOOLTIP } from "./chart";

interface Props { selected: string; fuel: string; region: string }

export default function Depreciation({ selected, fuel, region }: Props) {
  const [compared, setCompared] = useState<string[]>([]);
  const [lines, setLines] = useState<{ car: string; points: AgePoint[] }[]>([]);
  const [error, setError] = useState("");
  const cars = compared.length ? compared : selected ? [selected] : [];
  const key = cars.join(",");

  useEffect(() => {
    let current = true;
    setError("");
    if (!key) { setLines([]); return; }
    const query = new URLSearchParams();
    key.split(",").forEach((car) => query.append("car", car));
    if (fuel) query.set("fuel", fuel);
    if (region) query.set("region", region);
    request<typeof lines>(`/api/depreciation?${query}`)
      .then((data) => { if (current) setLines(data); })
      .catch((e: Error) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [key, fuel, region]);

  const name = (car: string) => car.split(":").map(label).join(" ");
  const ages = [...new Set(lines.flatMap((l) => l.points.map((p) => p.age)))].sort((a, b) => a - b);
  // Every year in the range gets a row, so ages without enough data show as a gap.
  const range = ages.length ? Array.from({ length: ages[ages.length - 1] - ages[0] + 1 }, (_, i) => ages[0] + i) : [];
  const data = range.map((age) => ({
    age,
    ...Object.fromEntries(lines.map((l) => [l.car, l.points.find((p) => p.age === age)?.median])),
  }));

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2">Median price by car age</h2>
        <div className="flex flex-wrap gap-2">
          {compared.map((car) => (
            <button key={car} className="button-line text-sm" onClick={() => setCompared(compared.filter((c) => c !== car))}>
              {name(car)} <span aria-hidden>×</span><span className="sr-only">remove</span>
            </button>
          ))}
          <button className="button-line text-sm" disabled={!selected || compared.includes(selected) || compared.length >= 3}
            onClick={() => setCompared([...compared, selected])}>
            Keep this model for comparison
          </button>
        </div>
      </div>
      <p className="mt-1 mb-4 max-w-prose text-muted">
        Different model years listed at the same time, not the same cars followed over the years. Uses the fuel and region filters.
      </p>
      {error && <p role="alert" className="text-red">{error}</p>}
      {data.length === 0 ? <p className="text-muted">Choose a make and model. Each age needs at least 20 listings.</p> : (
        <ResponsiveContainer width="100%" height={340}>
          <LineChart data={data} margin={{ right: 12 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            
            <XAxis dataKey="age" type="number" domain={["dataMin", "dataMax"]} allowDecimals={false} unit=" y" {...AXIS} />
            <YAxis tickFormatter={short} width={44} {...AXIS} />
            <Tooltip {...TOOLTIP} formatter={(v) => pln(Number(v))} labelFormatter={(a) => `Age: ${a} years`} />
            <Legend />
            {lines.map((l, i) => <Line key={l.car} dataKey={l.car} name={name(l.car)} stroke={COLORS[i]} strokeWidth={4} dot={{ r: 4, fill: COLORS[i] }} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
