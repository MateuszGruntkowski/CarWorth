const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const num = (value: number) => number.format(value).replace(/,/g, " ");
export const pln = (value: number) => `${num(value)} PLN`;
export const short = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1000 ? `${Math.round(value / 1000)}k` : `${value}`;

const SPECIAL: Record<string, string> = {
  bmw: "BMW", "mercedes-benz": "Mercedes-Benz", suv: "SUV", "petrol-lpg": "Petrol + LPG",
  "petrol-cng": "Petrol + CNG", hidrogen: "Hydrogen", etanol: "Ethanol",
};

export const label = (value: string) =>
  SPECIAL[value] ?? value.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
