import { Bar, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Bin } from "../api";
import { num, pln, short } from "../format";
import { AXIS, AXIS_DARK, INK, PAPER, RED, TOOLTIP } from "./chart";

interface Props { bins: Bin[]; marker?: number; markerLabel?: string; height?: number; dark?: boolean }

export default function Histogram({ bins, marker, markerLabel = "Estimate", height = 280, dark }: Props) {
  if (bins.length === 0) return <p>Fewer than 20 listings, so no chart is shown.</p>;
  const data = bins.map((b) => ({ ...b, middle: (b.from + b.to) / 2 }));
  const half = (bins[0].to - bins[0].from) / 2;
  const domain = [
    Math.min(bins[0].from, marker ?? Infinity),
    Math.max(bins[bins.length - 1].to, marker ?? 0),
  ];
  const axis = dark ? AXIS_DARK : AXIS;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 28, right: 12 }} barCategoryGap={2}>
        <XAxis dataKey="middle" type="number" domain={domain} tickFormatter={short} {...axis} />
        <YAxis width={40} tickFormatter={short} {...axis} />
        <Tooltip {...TOOLTIP} formatter={(v) => [num(Number(v)), "Listings"]}
          labelFormatter={(middle) => `${pln(Number(middle) - half)} to ${pln(Number(middle) + half)}`} />
        <Bar dataKey="count" fill={dark ? PAPER : INK} isAnimationActive={false} />
        {marker && <ReferenceLine x={marker} stroke={RED} strokeWidth={4}
          label={{ value: `${markerLabel} ${short(marker)}`, position: "top", fill: dark ? PAPER : RED, fontSize: 15, fontWeight: 800 }} />}
      </BarChart>
    </ResponsiveContainer>
  );
}
