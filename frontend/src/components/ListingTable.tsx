import type { Row } from "../api";
import { label, num, pln } from "../format";

export default function ListingTable({ rows }: { rows: Row[] }) {
  return (
    <table className="table">
      <thead>
        <tr><th>Car</th><th>Year</th><th className="right">Price</th><th className="right">Mileage</th><th className="right">Power</th>
          <th>Fuel</th><th>Gearbox</th><th>Region</th></tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            <td className="font-bold">{label(r.make)} {label(r.model)}</td>
            <td>{r.year}</td>
            <td className="right num text-xl">{pln(r.price)}</td>
            <td className="right">{num(r.mileage)} km</td>
            <td className="right">{r.engine_power ? `${r.engine_power} HP` : "n/a"}</td>
            <td>{label(r.fuel_type)}</td>
            <td>{label(r.gearbox)}</td>
            <td>{r.region}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
