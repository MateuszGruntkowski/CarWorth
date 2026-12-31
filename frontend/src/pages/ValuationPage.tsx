import { useState, type FormEvent } from "react";
import { request, type Defaults, type Options, type Valuation } from "../api";
import Explanation from "../components/Explanation";
import Histogram from "../components/Histogram";
import CarProfile from "../components/CarProfile";
import Gauge from "../components/Gauge";
import ListingTable from "../components/ListingTable";
import Select from "../components/Select";
import { label, num, pln } from "../format";

const EMPTY = {
  make: "", model: "", year: "", mileage: "", engine_power: "", engine_capacity: "", fuel_type: "",
  gearbox: "", body_type: "", transmission: "", region: "", damaged: "", no_accident: "", asking_price: "",
};
type Form = typeof EMPTY;
const NUMBERS = ["year", "mileage", "engine_power", "engine_capacity", "asking_price"];

const VERDICT = {
  below: ["Cheaper than usual", "bg-blue", "Below the typical range. Check the history and condition before deciding."],
  within: ["Fair price", "bg-ink", "Within the typical range for a car like this."],
  above: ["More expensive than usual", "bg-red", "Above the typical range. Extra equipment or condition may explain it."],
} as const;

export default function ValuationPage({ options }: { options: Options }) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [result, setResult] = useState<{ data: Valuation; form: Form } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: keyof Form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function chooseModel(model: string) {
    setForm((f) => ({ ...f, model }));
    if (!model) return;
    try {
      const query = new URLSearchParams({ make: form.make, model });
      if (form.year) query.set("year", form.year);
      const found = await request<Defaults>(`/api/defaults?${query}`);
      const filled = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v === null ? "" : String(v)]));
      setForm((f) => (f.model === model ? { ...f, ...filled } : f));
    } catch {
      // Prefill is optional; the fields can be filled in by hand.
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = Object.fromEntries(Object.entries(form)
      .filter(([, v]) => v !== "")
      .map(([k, v]) => [k, NUMBERS.includes(k) ? Number(v) : v]));
    try {
      setResult({ data: await request<Valuation>("/api/valuation", body), form });
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    }
    setBusy(false);
  }

  const input = (key: keyof Form, title: string, min: number, max: number, required = false, placeholder = "") => (
    <label className="field">
      {title}
      <input type="number" inputMode="numeric" value={form[key]} min={min} max={max} required={required}
        placeholder={placeholder} onChange={(e) => set(key)(e.target.value)} />
    </label>
  );

  const data = result?.data;
  const asking = result?.form.asking_price ? Number(result.form.asking_price) : undefined;

  return (
    <>
      <div className="on-ink">
        <div className="wrap grid gap-x-12 gap-y-6 py-10 lg:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col justify-between gap-6">
            <div>
              <h1 className="display text-4xl sm:text-6xl">What is your car worth?</h1>
              <p className="mt-4 text-xl text-mist">
                {form.model ? `${label(form.make)} ${label(form.model)} ${form.year}` : "Pick a make and model. The typical specification fills in by itself."}
              </p>
            </div>
            <CarProfile body={form.body_type || undefined} className="w-full" />
          </div>
          <form onSubmit={submit}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
              <Select title="Make" value={form.make} options={Object.keys(options.makes)} placeholder="Choose" required
                onChange={(make) => setForm((f) => ({ ...f, make, model: "" }))} />
              <Select title="Model" value={form.model} options={(options.makes[form.make] ?? []).map((m) => m.name)}
                placeholder="Choose" required disabled={!form.make} onChange={chooseModel} />
              {input("year", "Year", 1980, options.reference_year, true, "e.g. 2019")}
              {input("mileage", "Mileage (km)", 100, 1000000, true, "e.g. 120000")}
              <Select title="Fuel" value={form.fuel_type} options={options.fuel_types} placeholder="Choose" required onChange={set("fuel_type")} />
              <Select title="Gearbox" value={form.gearbox} options={["manual", "automatic"]} placeholder="Choose" required onChange={set("gearbox")} />
              {input("engine_power", "Power (HP)", 30, 1000, true)}
              {input("engine_capacity", "Engine size (cm³)", 0, 8500)}
              <Select title="Body type" value={form.body_type} options={options.body_types} onChange={set("body_type")} />
              <Select title="Drive" value={form.transmission} options={options.transmissions} onChange={set("transmission")} />
              <Select title="Region" value={form.region} options={options.regions} onChange={set("region")} />
              <Select title="Accident-free" value={form.no_accident} options={["yes", "no"]} placeholder="Not stated" onChange={set("no_accident")} />
              <Select title="Damaged" value={form.damaged} options={["yes", "no"]} placeholder="Not stated" onChange={set("damaged")} />
              {input("asking_price", "Asking price (PLN, optional)", 1, 100000000)}
            </div>
            <button disabled={busy} className="button mt-6 w-full">{busy ? "Estimating…" : "Estimate price"}</button>
            {error && <p role="alert" className="mt-3 font-bold text-white">{error}</p>}
          </form>
        </div>
      </div>

      {data && result && (
        <>
          {data.support < 5 && (
            <div role="alert" className="bg-red py-6 text-white">
              <div className="wrap">
                <p className="display text-2xl">{data.support === 0 ? "This car may not exist" : "Very little data for this car"}</p>
                <p className="mt-2 max-w-prose">
                  {data.support === 0 ? "No listings have" : `Only ${data.support} ${data.support === 1 ? "listing has" : "listings have"}`} this
                  model with this fuel and gearbox within two years of {result.form.year}.
                  {data.support === 0
                    ? ` Check the values. The model can still produce a number (${pln(data.price)}), but it should not be trusted.`
                    : " Treat the estimate with caution."}
                </p>
              </div>
            </div>
          )}
          {data.support > 0 && <section className="wrap grid items-center gap-x-12 gap-y-6 py-12 lg:grid-cols-2" aria-live="polite">
            <div>
              <h2 className="h2">{label(result.form.make)} {label(result.form.model)}, {result.form.year}</h2>
              <p className="num mt-3 text-6xl sm:text-8xl">{num(data.price)}</p>
              <p className="mt-1 text-xl font-bold">PLN estimated asking price, March {options.reference_year}</p>
              <p className="mt-5 text-lg">Typical range <b>{pln(data.low)}</b> to <b>{pln(data.high)}</b></p>
              <p className="mt-2 max-w-prose text-muted">
                Based on {num(data.model_listings)} listings of this model.
                {data.model_listings < 50 && " That is few, so treat the estimate with caution."}
                {options.metrics && ` On test data the range contained the real price in ${Math.round(options.metrics.range_coverage_pct)}% of cases.`}
              </p>
            </div>
            <div>
              <Gauge low={data.low} price={data.price} high={data.high} asking={asking} />
              {data.verdict && asking && (
                <div className={`mt-2 p-5 text-white ${VERDICT[data.verdict][1]}`}>
                  <p className="display text-2xl">{VERDICT[data.verdict][0]}</p>
                  <p className="mt-2">Asking price {pln(asking)}. {VERDICT[data.verdict][2]}</p>
                </div>
              )}
            </div>
          </section>}

          {data.support > 0 && (
            <>
            <section className="on-ink py-12">
              <div className="wrap">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="h2">Prices of similar cars</h2>
                    <p className="mt-2 max-w-prose text-mist">{num(data.similar_count)} listings: {data.similar_rule}.</p>
                  </div>
                  <div className="flex flex-wrap gap-10">
                    <p><span className="num block text-4xl">{data.similar_median ? pln(data.similar_median) : "not enough data"}</span>
                      <span className="text-mist">median</span></p>
                    {data.same_year_median && data.same_year_count < data.similar_count && (
                      <p><span className="num block text-4xl">{pln(data.same_year_median)}</span>
                        <span className="text-mist">median of {num(data.same_year_count)} from {result.form.year} only</span></p>
                    )}
                  </div>
                </div>
                <div className="mt-4"><Histogram bins={data.similar_histogram} marker={data.price} height={320} dark /></div>
              </div>
            </section>

            <section className="wrap py-12">
              <div className="max-w-4xl">
                <h2 className="h2 mb-2">What shaped this estimate</h2>
                <Explanation explanation={data.explanation} />
              </div>
            </section>

            <section className="wrap pb-14">
              <h2 className="h2 mb-3">Closest listings</h2>
              {data.similar.length === 0 ? <p>No similar listings.</p>
                : <div className="overflow-x-auto"><ListingTable rows={data.similar} /></div>}
            </section>
            </>
          )}
        </>
      )}
    </>
  );
}
