import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import type { SelectField } from './SelectField.tsx';

export function DownwardSelectField({ id, label, value, options, onChange, name, disabled, className, hideLabel }: ComponentProps<typeof SelectField> & { hideLabel?: boolean }) {
  const uid = useId();
  const fieldId = id ?? uid;
  const trigger = useRef<HTMLButtonElement>(null);
  const choices = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const expanded = open && !disabled && options.length > 0;

  useEffect(() => {
    if (!expanded) return;
    const list = choices.current;
    const option = list?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? list?.querySelector('button');
    option?.focus();
  }, [expanded]);

  function closeAndFocus() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className={`field downward-field${className ? ` ${className}` : ''}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && expanded) {
          event.preventDefault();
          event.stopPropagation();
          closeAndFocus();
          return;
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        if (disabled || !options.length) return;
        if (!expanded) {
          setOpen(true);
          return;
        }
        const buttons = Array.from(choices.current?.querySelectorAll('button') ?? []);
        const active = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = active + (event.key === 'ArrowDown' ? 1 : -1);
        buttons[Math.max(0, Math.min(next, buttons.length - 1))]?.focus();
      }}>
      <label htmlFor={fieldId} id={`${uid}-label`} className={hideLabel ? 'visually-hidden' : undefined}>{label}</label>
      {name && <input type="hidden" name={name} value={selected?.value ?? ''} disabled={disabled} />}
      <div className="downward-field__control">
        <button id={fieldId} ref={trigger} type="button" className="downward-field__trigger"
          disabled={disabled || options.length === 0} aria-expanded={expanded} aria-controls={expanded ? `${uid}-choices` : undefined}
          aria-labelledby={`${uid}-label ${uid}-value`} onClick={() => setOpen(!expanded)}>
          <span id={`${uid}-value`}>{selected?.label ?? 'Válassz…'}</span>
        </button>
        {expanded && <ul id={`${uid}-choices`} ref={choices} className="downward-field__choices" aria-labelledby={`${uid}-label`}>
          {options.map((option) => <li key={option.value}>
            <button type="button" aria-pressed={option.value === value} onClick={() => {
              closeAndFocus();
              onChange(option.value);
            }}>{option.label}</button>
          </li>)}
        </ul>}
      </div>
    </div>
  );
}
