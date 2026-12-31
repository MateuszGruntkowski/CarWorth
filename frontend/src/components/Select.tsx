import { label } from "../format";

interface Props {
  title: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}

export default function Select({ title, value, options, onChange, placeholder = "Any", ...rest }: Props) {
  return (
    <label className="field">
      {title}
      <select aria-label={title} value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>{label(option)}</option>
        ))}
      </select>
    </label>
  );
}
