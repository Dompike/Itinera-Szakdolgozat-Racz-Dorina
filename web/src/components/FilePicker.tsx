import { useRef, useState } from 'react';
import { Icon } from './Graphics.tsx';

export function FilePicker({ id, name, accept, helpId, disabled, onFileChange }: {
  id: string;
  name?: string;
  accept: string;
  helpId: string;
  disabled?: boolean;
  onFileChange?: (file: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');

  return <div className="file-picker">
    <input ref={input} id={id} name={name} type="file" accept={accept} disabled={disabled} hidden onChange={(event) => {
      const file = event.currentTarget.files?.[0] ?? null;
      setFileName(file?.name ?? '');
      onFileChange?.(file);
    }} />
    <button type="button" className="btn btn--secondary btn--sm" onClick={() => input.current?.click()}
      disabled={disabled} aria-describedby={`${id}-status ${helpId}`}>
      <Icon name="plus" className="icon icon--sm" />Fájl kiválasztása
    </button>
    <span id={`${id}-status`} className="file-picker__status" role="status">{fileName || 'Nincs kiválasztott fájl'}</span>
  </div>;
}
