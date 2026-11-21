import { useId } from 'react';

export function SelectField({ id, label, value, options, onChange, name, disabled, className }: {
  id?: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  name?: string;
  disabled?: boolean;
  className?: string;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const selectedValue = options.some((option) => option.value === value) ? value : '';

  return (
    <div className={className ? `field ${className}` : 'field'}>
      <label htmlFor={fieldId}>{label}</label>
      <select id={fieldId} name={name} value={selectedValue} disabled={disabled}
        onChange={(event) => onChange(event.target.value)}>
        {selectedValue === '' && !options.some((option) => option.value === '') && <option value="" disabled>Válassz…</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  );
}
