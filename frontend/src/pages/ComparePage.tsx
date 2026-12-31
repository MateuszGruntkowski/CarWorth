import { useState, type FormEvent } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { request, type Defaults, type Options, type Valuation } from "../api";
import { AXIS, COLORS, TOOLTIP } from "../components/chart";
import CarProfile from "../components/CarProfile";
import Select from "../components/Select";
import { label, num, pln, short } from "../format";

const EMPTY = {
  make: "", model: "", year: "", mileage: "", fuel_type: "", gearbox: "",
  engine_power: "", engine_capacity: "", body_type: "", transmission: "", asking_price: "",
};
type Car = typeof EMPTY & { id: number };
type Result = { car: Car; data: Valuation };
const ON_DARK = ["#f4f0e6", "#e00a17", "#5a78ff"];
const NUMBERS = ["year", "mileage", "engine_power", "engine_capacity", "asking_price"];
const title = (car: Car) => `${label(car.make)} ${label(car.model)} ${car.year}`;

export default function ComparePage({ options }: { options: Options }) {
  const [cars, setCars] = useState<Car[]>([{ ...EMPTY, id: 1 }, { ...EMPTY, id: 2 }]);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = (id: number, change: Partial<Car>) => {
    setResults([]);
    setCars((list) => list.map((c) => (c.id === id ? { ...c, ...change } : c)));
  };

  async function chooseModel(car: Car, model: string) {
    update(car.id, { model });
    if (!model) return;
    try {
      const query = new URLSearchParams({ make: car.make, model });
      if (car.year) query.set("year", car.year);
      const found = await request<Defaults>(`/api/defaults?${query}`);
      update(car.id, Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v === null ? "" : String(v)])));
    } catch {
      // Prefill is optional.
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setResults(await Promise.all(cars.map(async (car) => {
        const body = Object.fromEntries(Object.entries(car)
          .filter(([k, v]) => k !== "id" && v !== "")
          .map(([k, v]) => [k, NUMBERS.includes(k) ? Number(v) : v]));
        return { car, data: await request<Valuation>("/api/valuation", body) };
      })));
    } catch (e) {
      setResults([]);
      setError((e as Error).message);
    }
    setBusy(false);
  }

  const number = (car: Car, key: keyof typeof EMPTY, name: string, min: number, max: number, required = true) => (
    <label className="field">
      {name}
      <input type="number" min={min} max={max} required={required} value={car[key]}
        onChange={(e) => update(car.id, { [key]: e.target.value })} />
    </label>
  );

  const priced = results.filter((r) => r.car.asking_price && r.data.support > 0);
  const ratio = (r: Result) => Number(r.car.asking_price) / r.data.price - 1;
  const best = [...priced].sort((a, b) => ratio(a) - ratio(b))[0];

  const rows: [string, (r: Result) => string][] = [
    ["Mileage", (r) => `${num(Number(r.car.mileage))} km`],
    ["Fuel", (r) => label(r.car.fuel_type)],
    ["Gearbox", (r) => label(r.car.gearbox)],
    ["Power", (r) => `${r.car.engine_power} HP`],
    ["Engine size", (r) => (r.car.engine_capacity ? `${num(Number(r.car.engine_capacity))} cm³` : "n/a")],
    ["Body type", (r) => (r.car.body_type ? label(r.car.body_type) : "n/a")],
    ["Drive", (r) => (r.car.transmission ? label(r.car.transmission) : "n/a")],
    ["Estimated price", (r) => pln(r.data.price)],
    ["Typical range", (r) => `${num(r.data.low)} to ${num(r.data.high)}`],
    ["Median of similar cars", (r) => (r.data.similar_median ? pln(r.data.similar_median) : "not enough data")],
    ["Similar listings", (r) => num(r.data.similar_count)],
    ["Asking price", (r) => (r.car.asking_price ? pln(Number(r.car.asking_price)) : "not given")],
    ["Asking against estimate", (r) => (r.car.asking_price ? `${ratio(r) > 0 ? "+" : "−"}${Math.abs(ratio(r) * 100).toFixed(0)}%` : "n/a")],
  ];
  const chart = results.length ? [
    { name: "Estimate", ...Object.fromEntries(results.map((r) => [r.car.id, r.data.price])) },
    { name: "Median of similar", ...Object.fromEntries(results.map((r) => [r.car.id, r.data.similar_median])) },
    { name: "Asking price", ...Object.fromEntries(results.map((r) => [r.car.id, Number(r.car.asking_price) || null])) },
  ] : [];

  const reset = (next: Car[]) => { setResults([]); setCars(next); };
  const columns = cars.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";

  return (
    <>
      <form onSubmit={submit} className="on-ink py-10">
        <div className="wrap">
          <h1 className="display text-4xl sm:text-6xl">Head to head</h1>
          <p className="mt-3 text-xl text-mist">Which offer is priced better against its own market?</p>
          <div className={`mt-8 grid gap-x-10 gap-y-10 ${columns}`}>
            {cars.map((car, i) => (
              <fieldset key={car.id} className="min-w-0">
                <legend className="sr-only">Car {i + 1}</legend>
                <CarProfile body={car.body_type || undefined} color={ON_DARK[i]} className="mx-auto w-full max-w-md" />
                <div className="mt-3 mb-4 flex items-center justify-between gap-3 border-b-4 pb-2" style={{ borderColor: ON_DARK[i] }}>
                  <h2 className="h2">{car.model ? `${label(car.make)} ${label(car.model)}` : `Car ${i + 1}`}</h2>
                  {cars.length > 2 && <button type="button" className="underline" onClick={() => reset(cars.filter((c) => c.id !== car.id))}>Remove</button>}
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                  <Select title="Make" value={car.make} options={Object.keys(options.makes)} placeholder="Choose" required
                    onChange={(make) => update(car.id, { make, model: "" })} />
                  <Select title="Model" value={car.model} options={(options.makes[car.make] ?? []).map((m) => m.name)}
                    placeholder="Choose" required disabled={!car.make} onChange={(m) => chooseModel(car, m)} />
                  {number(car, "year", "Year", 1980, options.reference_year)}
                  {number(car, "mileage", "Mileage (km)", 100, 1000000)}
                  <Select title="Fuel" value={car.fuel_type} options={options.fuel_types} placeholder="Choose" required onChange={(v) => update(car.id, { fuel_type: v })} />
                  <Select title="Gearbox" value={car.gearbox} options={["manual", "automatic"]} placeholder="Choose" required onChange={(v) => update(car.id, { gearbox: v })} />
                  {number(car, "engine_power", "Power (HP)", 30, 1000)}
                  {number(car, "asking_price", "Asking price (optional)", 1, 100000000, false)}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-4">
            <button className="button" disabled={busy}>{busy ? "Comparing…" : "Compare cars"}</button>
            <button type="button" className="button-line" style={{ minHeight: 52 }} disabled={cars.length >= 3}
              onClick={() => reset([...cars, { ...EMPTY, id: Math.max(...cars.map((c) => c.id)) + 1 }])}>
              Add a third car
            </button>
          </div>
          {error && <p role="alert" className="mt-3 font-bold">{error}</p>}
        </div>
      </form>

      {results.length > 0 && (
        <>
          <section className="bg-red py-10 text-white" aria-live="polite">
            <div className="wrap">
              {priced.length >= 2 ? (
                <>
                  <p className="display text-3xl sm:text-5xl">{title(best.car)} is the better priced offer</p>
                  <p className="mt-3 text-lg">It has the lowest asking price relative to its estimate. Condition and equipment are not taken into account.</p>
                </>
              ) : <p className="text-xl font-bold">Enter asking prices for at least two cars to see which offer is cheaper relative to the market.</p>}
            </div>
          </section>

          <section className={`wrap grid gap-10 py-12 ${columns}`}>
            {results.map((r, i) => (
              <div key={r.car.id} className="border-t-8 pt-4" style={{ borderColor: COLORS[i] }}>
                <h2 className="h2">{title(r.car)}</h2>
                <p className="num mt-4 text-5xl">{num(r.data.price)}</p>
                <p className="font-bold">PLN estimate</p>
                {r.data.support < 5 && (
                  <p role="alert" className="mt-3 bg-red p-3 font-bold text-white">
                    {r.data.support === 0
                      ? "No listings match this year, fuel and gearbox. Do not trust this estimate."
                      : `Only ${r.data.support} similar ${r.data.support === 1 ? "listing" : "listings"}. Treat with caution.`}
                  </p>
                )}
                {r.car.asking_price && (
                  <>
                    <p className={`num mt-5 text-5xl ${ratio(r) > 0 ? "text-red" : "text-blue"}`}>
                      {ratio(r) > 0 ? "+" : "−"}{Math.abs(ratio(r) * 100).toFixed(0)}%
                    </p>
                    <p>asking price of {pln(Number(r.car.asking_price))} against the estimate</p>
                  </>
                )}
              </div>
            ))}
          </section>

          <section className="bg-sand py-12">
            <div className="wrap">
              <h2 className="h2 mb-4">Price differences</h2>
              <ResponsiveContainer width="100%" height={340}>
                <BarChart data={chart} barGap={4}>
                  <CartesianGrid stroke="#c4bca8" vertical={false} />
                  <XAxis dataKey="name" {...AXIS} />
                  <YAxis width={44} tickFormatter={short} {...AXIS} />
                  <Tooltip {...TOOLTIP} formatter={(v) => pln(Number(v))} />
                  <Legend />
                  {results.map((r, i) => <Bar key={r.car.id} dataKey={r.car.id} name={title(r.car)} fill={COLORS[i]} isAnimationActive={false} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="wrap overflow-x-auto py-12">
            <h2 className="h2 mb-4">Specification</h2>
            <table className="table">
              <thead><tr><th><span className="sr-only">Property</span></th>
                {results.map((r, i) => <th key={r.car.id} style={{ color: COLORS[i] }}>{title(r.car)}</th>)}</tr></thead>
              <tbody>
                {rows.map(([name, value]) => (
                  <tr key={name}><td className="font-bold">{name}</td>
                    {results.map((r) => <td key={r.car.id}>{value(r)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </>
  );
}
