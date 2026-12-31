import { useEffect, useState } from "react";
import { request, type Options } from "./api";
import { num } from "./format";
import ComparePage from "./pages/ComparePage";
import DashboardPage from "./pages/DashboardPage";
import ExplorerPage from "./pages/ExplorerPage";
import ValuationPage from "./pages/ValuationPage";

const PAGES = [["dashboard", "Dashboard"], ["valuation", "Valuation"], ["explorer", "Explorer"], ["compare", "Compare"]] as const;
const pageFromHash = () => PAGES.find(([id]) => window.location.hash === `#${id}`)?.[0] ?? "dashboard";

export default function App() {
  const [page, setPage] = useState(pageFromHash);
  const [options, setOptions] = useState<Options | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    request<Options>("/api/options").then(setOptions).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="on-ink border-b-4 border-red">
        <div className="wrap flex flex-wrap items-stretch justify-between gap-x-8">
          <a href="#dashboard" className="display flex items-center gap-2 py-4 text-2xl italic">
            <span aria-hidden className="inline-block h-6 w-3 -skew-x-12 bg-red" />CarWorth
          </a>
          <nav className="-mx-5 flex w-[calc(100%+2.5rem)] sm:mx-0 sm:w-auto">
            {PAGES.map(([id, title]) => (
              <a key={id} href={`#${id}`} aria-current={page === id ? "page" : undefined}
                className={`flex flex-1 items-center justify-center px-2 py-3 text-sm font-bold sm:flex-none sm:px-5 sm:text-base ${page === id ? "bg-red text-white" : "text-mist hover:text-white"}`}>
                {title}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="flex-1">
        {error && <p role="alert" className="wrap py-10 text-lg">Could not load data. {error}</p>}
        {!options && !error && <p className="wrap py-10 text-lg">Loading data…</p>}
        {options && (
          <>
            {page === "dashboard" && <DashboardPage options={options} />}
            {/* Forms stay mounted so that switching tabs does not clear them. */}
            <div hidden={page !== "valuation"}><ValuationPage options={options} /></div>
            {page === "explorer" && <ExplorerPage options={options} />}
            <div hidden={page !== "compare"}><ComparePage options={options} /></div>
          </>
        )}
      </main>
      <footer className="on-ink py-8 text-sm">
        <p className="wrap text-mist">
          {options && `${num(options.total_listings)} listings collected in March ${options.reference_year}. `}
          Asking prices, not sale prices. Data: karoljarzabek0/car_dataset_EDA, educational use only.
        </p>
      </footer>
    </div>
  );
}
