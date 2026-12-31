export interface Options {
  makes: Record<string, { name: string; count: number }[]>;
  fuel_types: string[];
  body_types: string[];
  transmissions: string[];
  regions: string[];
  total_listings: number;
  reference_year: number;
  metrics: { median_error_pct: number; mae: number; range_coverage_pct: number } | null;
}

export interface Defaults {
  engine_power: number | null;
  engine_capacity: number | null;
  fuel_type: string | null;
  gearbox: string | null;
  body_type: string | null;
  transmission: string | null;
}

export interface Bin { from: number; to: number; count: number }

export interface Row {
  make: string;
  model: string;
  year: number;
  mileage: number;
  engine_power: number | null;
  fuel_type: string;
  gearbox: string;
  region: string;
  price: number;
}

export interface Search {
  total: number;
  page_size: number;
  rows: Row[];
  sample: { mileage: number; year: number; price: number }[];
}

export interface Valuation {
  similar_rule: string;
  similar_count: number;
  similar_median: number | null;
  same_year_count: number;
  same_year_median: number | null;
  similar_histogram: Bin[];
  explanation: { starting_price: number; factors: { name: string; effect_pct: number }[] };
  price: number;
  low: number;
  high: number;
  verdict: "below" | "within" | "above" | null;
  model_listings: number;
  support: number;
  similar: Row[];
}

export interface Group { name: string; count: number; median_price: number }
export interface AgePoint { age: number; count: number; median: number; p25: number; p75: number }

export interface Market {
  count: number;
  median_price: number | null;
  median_mileage: number | null;
  median_year: number | null;
  mean_price: number | null;
  histogram: Bin[];
  mileage_bands: { mileage: number; count: number; median: number }[];
  top_models: { make: string; model: string; count: number; median_price: number }[];
  by_make: Group[];
  depreciation: AgePoint[];
  by_fuel: Group[];
  by_gearbox: Group[];
  by_region: Group[];
}

export async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  } : undefined);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === "string" ? error.detail
      : "The request failed. Check the values and that the API is running.");
  }
  return response.json();
}
