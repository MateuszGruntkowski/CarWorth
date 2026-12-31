import { useEffect, useState } from "react";
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { request, type Options, type Search } from "../api";
import { AXIS, BLUE, GRID, TOOLTIP } from "../components/chart";
import Depreciation from "../components/Depreciation";
import ListingTable from "../components/ListingTable";
import Select from "../components/Select";
import { num, pln, short } from "../format";

const EMPTY = {
  make: "", model: "", fuel: "", gearbox: "", body: "", region: "",
  year_from: "", year_to: "", price_from: "", price_to: "", mileage_to: "",
};
const SORTS: Record<string, string> = {
  "price:asc": "Price: low to high", "price:desc": "Price: high to low",
  "year:desc": "Year: newest first", "year:asc": "Year: oldest first",
  "mileage:asc": "Mileage: lowest first", "mileage:desc": "Mileage: highest first",
};

export default function ExplorerPage({ options }: { options: Options }) {
  const [filters, setFilters] = useState(EMPTY);
  const [sort, setSort] = useState("price:asc");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Search | null>(null);
  const [error, setError] = useState("");
  const [axis, setAxis] = useState<"mileage" | "year">("mileage");
  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value, ...(key === "make" ? { model: "" } : {}) }));
  };

  useEffect(() => {
    let current = true;
    const [by, order] = sort.split(":");
    const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
    query.set("sort", by);
    query.set("order", order);
    query.set("page", String(page));
    const timer = setTimeout(() => {
      request<Search>(`/api/listings?${query}`)
        .then((data) => { if (current) { setResult(data); setError(""); } })
        .catch((e: Error) => { if (current) setError(e.message); });
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [filters, sort, page]);

  const years = Array.from({ length: options.reference_year - 1989 }, (_, i) => String(options.reference_year - i));
  const input = (key: keyof typeof EMPTY, title: string) => (
    <label className="field">
      {title}
      <input type="number" min={0} inputMode="numeric" value={filters[key]} placeholder="Any"
        onChange={(e) => set(key)(e.target.value)} />
    </label>
  );
  const pages = result ? Math.max(1, Math.ceil(result.total / result.page_size)) : 1;

  return (
    <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="on-ink px-5 py-8">
        <h1 className="display mb-6 text-3xl">Explore the market</h1>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-2">
          <Select title="Make" value={filters.make} options={Object.keys(options.makes)} onChange={set("make")} />
        <Select title="Model" value={filters.model} options={(options.makes[filters.make] ?? []).map((m) => m.name)} disabled={!filters.make} onChange={set("model")} />
        <Select title="Fuel" value={filters.fuel} options={options.fuel_types} onChange={set("fuel")} />
        <Select title="Gearbox" value={filters.gearbox} options={["manual", "automatic"]} onChange={set("gearbox")} />
        <Select title="Body type" value={filters.body} options={options.body_types} onChange={set("body")} />
        <Select title="Region" value={filters.region} options={options.regions} onChange={set("region")} />
        <Select title="Year from" value={filters.year_from} options={years} onChange={set("year_from")} />
        <Select title="Year to" value={filters.year_to} options={years} onChange={set("year_to")} />
        {input("price_from", "Price from (PLN)")}
        {input("price_to", "Price to (PLN)")}
        {input("mileage_to", "Mileage up to (km)")}
        </div>
        <button className="button-line mt-6 w-full" onClick={() => { setFilters(EMPTY); setPage(1); }}>Clear filters</button>
      </aside>

      <div className="min-w-0 px-5 py-8 lg:px-8">
        {error && <p role="alert" className="mb-4 text-red">{error}</p>}
        <p className="num text-6xl sm:text-8xl">{result ? num(result.total) : "…"}</p>
        <p className="text-xl font-bold">matching listings</p>

        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="h2">Price against {axis}</h2>
            <div className="flex">
              {(["mileage", "year"] as const).map((x) => (
                <button key={x} aria-pressed={axis === x} onClick={() => setAxis(x)}
                  className={`border-2 border-ink px-4 py-2 font-bold ${axis === x ? "bg-ink text-white" : ""}`}>
                  {x === "year" ? "Year" : "Mileage"}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-1 mb-3 text-muted">Each dot is a listing, up to 700 picked at random.</p>
          <ResponsiveContainer width="100%" height={420}>
            <ScatterChart margin={{ right: 12 }}>
              <CartesianGrid stroke={GRID} />
              <XAxis dataKey={axis} type="number" name={axis === "year" ? "Year" : "Mileage"} domain={["auto", "auto"]}
                tickFormatter={axis === "year" ? String : short} {...AXIS} />
              <YAxis dataKey="price" type="number" name="Price" width={44} tickFormatter={short} {...AXIS} />
              <Tooltip {...TOOLTIP} formatter={(v, name) => (name === "Price" ? pln(Number(v)) : name === "Mileage" ? `${num(Number(v))} km` : v)} />
              <Scatter data={result?.sample ?? []} fill={BLUE} fillOpacity={0.55} isAnimationActive={false} />
            </ScatterChart>
          </ResponsiveContainer>
        </section>

        <section className="mt-12">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="h2">Listings</h2>
            <label className="field">
              Sort
              <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
                {Object.entries(SORTS).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
              </select>
            </label>
          </div>
          <div className="overflow-x-auto">{result && <ListingTable rows={result.rows} />}</div>
          {result?.total === 0 && <p className="p-4">Nothing matches. Remove a filter.</p>}
          <div className="mt-4 flex items-center justify-end gap-4 font-bold">
            <button className="button-line" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {num(page)} of {num(pages)}</span>
            <button className="button-line" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </section>

        <div className="mt-14">
          <Depreciation selected={filters.make && filters.model ? `${filters.make}:${filters.model}` : ""} fuel={filters.fuel} region={filters.region} />
        </div>
      </div>
    </div>
  );
}
