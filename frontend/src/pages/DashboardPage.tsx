import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { request, type Market, type Options } from "../api";
import CarProfile from "../components/CarProfile";
import { AXIS, GRID, INK, RED, TOOLTIP } from "../components/chart";
import Histogram from "../components/Histogram";
import Ranking from "../components/Ranking";
import Select from "../components/Select";
import { label, num, pln, short } from "../format";

export default function DashboardPage({ options }: { options: Options }) {
  const [filters, setFilters] = useState({ fuel: "", region: "", year_from: "", year_to: "" });
  const [market, setMarket] = useState<Market | null>(null);
  const [error, setError] = useState("");
  const set = (key: keyof typeof filters) => (value: string) => setFilters((f) => ({ ...f, [key]: value }));
  const years = Array.from({ length: options.reference_year - 1999 }, (_, i) => String(options.reference_year - i));

  useEffect(() => {
    let current = true;
    const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
    request<Market>(`/api/market?${query}`)
      .then((data) => { if (current) { setMarket(data); setError(""); } })
      .catch((e: Error) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [filters]);

  const ready = market && market.median_price !== null ? market : null;
  const area = <T extends object>(data: T[], x: keyof T & string, format: (v: number) => string, color: string, height: number) => (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 16 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey={x as string} type="number" domain={["dataMin", "dataMax"]} tickFormatter={format} {...AXIS} />
        <YAxis width={44} tickFormatter={short} {...AXIS} />
        <Tooltip {...TOOLTIP} formatter={(v) => [pln(Number(v)), "Median price"]} labelFormatter={(v) => format(Number(v))} />
        <Area dataKey="median" stroke={color} strokeWidth={5} fill={color} fillOpacity={0.12} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
  const busiest = ready?.top_models[0]?.count ?? 1;
  const fuelTotal = ready?.by_fuel.reduce((sum, g) => sum + g.count, 0) ?? 1;
  const FUEL_COLORS = ["bg-ink", "bg-red", "bg-blue", "bg-[#8d93ab]", "bg-[#c9b98f]", "bg-[#ff7a59]", "bg-[#5b6794]"];

  return (
    <>
      <div className="on-ink">
        <div className="wrap pt-10 pb-8">
          <div className="grid items-end gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <h1 className="display text-4xl sm:text-6xl">The used car market in Poland</h1>
              {ready && (
                <>
                  <p className="num mt-8 text-6xl sm:text-8xl">{num(ready.median_price!)}</p>
                  <p className="text-xl font-bold">PLN median asking price</p>
                </>
              )}
            </div>
            <CarProfile body="coupe" className="w-full" />
          </div>
          {ready && (
            <dl className="mt-8 grid grid-cols-2 gap-6 border-t-2 border-navy pt-6 lg:grid-cols-4">
              {[["listings", num(ready.count)], ["average price", pln(ready.mean_price!)],
                ["median mileage", `${num(ready.median_mileage!)} km`], ["median model year", String(ready.median_year)]].map(([name, value]) => (
                <div key={name} className="flex flex-col-reverse"><dt className="text-mist">{name}</dt><dd className="num text-2xl sm:text-3xl">{value}</dd></div>
              ))}
            </dl>
          )}
        </div>
        <div className="bg-navy py-5">
          <div className="wrap grid grid-cols-2 gap-3 md:grid-cols-4 [&_select]:!bg-ink">
            <Select title="Fuel" value={filters.fuel} options={options.fuel_types} onChange={set("fuel")} />
            <Select title="Region" value={filters.region} options={options.regions} onChange={set("region")} />
            <Select title="Year from" value={filters.year_from} options={years} onChange={set("year_from")} />
            <Select title="Year to" value={filters.year_to} options={years} onChange={set("year_to")} />
          </div>
        </div>
        {ready && (
          <div className="wrap py-10">
            <h2 className="h2">Where the prices sit</h2>
            <p className="mt-1 mb-2 text-mist">The last bar also holds the most expensive 2% of listings.</p>
            <Histogram bins={ready.histogram} marker={ready.median_price!} markerLabel="Median" height={320} dark />
          </div>
        )}
      </div>

      {error && <p role="alert" className="wrap py-10 text-red">{error}</p>}
      {!market && !error && <p className="wrap py-10">Loading listings…</p>}
      {market && !ready && <p className="wrap py-10 text-lg font-bold">Fewer than 20 listings match. Widen the filters.</p>}
      {ready && (
        <>
          <section className="wrap grid gap-8 py-14 lg:grid-cols-[1fr_17rem]">
            <div>
              <h2 className="display mb-6 text-3xl sm:text-4xl">What age does to the price</h2>
              {area(ready.depreciation, "age", (v) => `${v} y`, RED, 360)}
            </div>
            <dl className="grid grid-cols-2 content-center gap-5 lg:grid-cols-1">
              {ready.depreciation.filter((p) => [1, 5, 10, 15].includes(p.age)).map((p) => (
                <div key={p.age} className="flex flex-col-reverse border-l-6 border-red pl-4">
                  <dt>median at {p.age} {p.age === 1 ? "year" : "years"}</dt>
                  <dd className="num text-3xl">{pln(p.median)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="bg-sand py-14">
            <div className="wrap grid gap-12 lg:grid-cols-[1.15fr_1fr]">
              <div>
                <h2 className="h2 mb-4">Most listed models</h2>
                <ol className="space-y-1">
                  {ready.top_models.map((m, i) => (
                    <li key={`${m.make}-${m.model}`} className="grid grid-cols-[3rem_1fr_auto] items-stretch bg-white">
                      <span className={`num flex items-center justify-center text-xl text-white ${i < 3 ? "bg-red" : "bg-ink"}`}>{i + 1}</span>
                      <span className="min-w-0 px-3 py-2">
                        <span className="block truncate font-bold">{label(m.make)} {label(m.model)}</span>
                        <span className="mt-1 flex items-center gap-2 text-sm text-muted">
                          <span className="h-1.5 bg-ink" style={{ width: `${(m.count / busiest) * 55}%` }} />{num(m.count)}
                        </span>
                      </span>
                      <span className="num self-center pr-3 text-lg">{pln(m.median_price)}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <h2 className="h2 mb-4">Median price by make</h2>
                <Ranking groups={ready.by_make} />
              </div>
            </div>
          </section>

          <section className="wrap py-14">
            <h2 className="h2 mb-4">What runs them</h2>
            <div className="flex h-12" aria-hidden>
              {ready.by_fuel.map((g, i) => <div key={g.name} className={FUEL_COLORS[i]} style={{ width: `${(g.count / fuelTotal) * 100}%` }} />)}
            </div>
            <ul className="mt-5 grid grid-cols-2 gap-6 md:grid-cols-4">
              {ready.by_fuel.map((g, i) => (
                <li key={g.name}>
                  <p className="flex items-center gap-2 font-bold"><span className={`h-4 w-4 shrink-0 ${FUEL_COLORS[i]}`} />{label(g.name)}</p>
                  <p className="num mt-1 text-2xl">{pln(g.median_price)}</p>
                  <p className="text-sm text-muted">{g.count / fuelTotal < 0.001 ? "under 0.1" : ((g.count / fuelTotal) * 100).toFixed(1)}% of listings</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-red py-12 text-white">
            <div className="wrap">
              <h2 className="h2 mb-6">Manual or automatic</h2>
              <div className="grid gap-8 sm:grid-cols-2">
                {ready.by_gearbox.map((g) => (
                  <p key={g.name}>
                    <span className="num block text-5xl sm:text-7xl">{num(g.median_price)}</span>
                    <span className="text-lg font-bold">PLN median, {label(g.name).toLowerCase()} ({num(g.count)} listings)</span>
                  </p>
                ))}
              </div>
            </div>
          </section>

          <section className="wrap grid gap-12 py-14 lg:grid-cols-2">
            <div>
              <h2 className="h2 mb-4">Price by mileage</h2>
              {area(ready.mileage_bands, "mileage", (v) => `${short(v)} km`, INK, 340)}
              <p className="mt-6 max-w-prose text-muted">Groups differ in age and mileage, so a gap between medians is not caused by one factor alone.</p>
            </div>
            <div>
              <h2 className="h2 mb-4">By region</h2>
              <Ranking groups={ready.by_region} columns="gap-8 sm:columns-2 [&_.text-lg]:text-base [&_.text-sm]:hidden" />
            </div>
          </section>
        </>
      )}
    </>
  );
}
