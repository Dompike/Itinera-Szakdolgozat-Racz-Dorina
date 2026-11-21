import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Graphics.tsx';

const toastIcons = { success: 'check', error: 'alert', info: 'info', ai: 'sparkle' } as const;
export type Notice = { type: keyof typeof toastIcons; message: string; action?: { label: string; onClick: () => void } };

export function ToastRegion({ children }: { children: ReactNode }) {
  return createPortal(<div className="toast-region">{children}</div>, document.body);
}

export function Toast({ notice, actionDisabled }: { notice: Notice; actionDisabled?: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  const { type, message, action } = notice;

  useEffect(() => {
    const timer = window.setTimeout(() => setDismissed(true), action ? 7000 : 4200);
    return () => window.clearTimeout(timer);
  }, [action]);

  if (dismissed) return null;
  return <div className={`toast toast--${type}`} role={type === 'error' ? 'alert' : 'status'}>
    <span className="toast__icon"><Icon name={toastIcons[type]} /></span>
    <span className="toast__msg">{message}</span>
    {action && <button className="toast__action" type="button" disabled={actionDisabled} onClick={() => {
      action.onClick();
      setDismissed(true);
    }}>{action.label}</button>}
    <button className="icon-btn icon-btn--sm" type="button" aria-label="Értesítés bezárása" onClick={() => setDismissed(true)}><Icon name="x" /></button>
  </div>;
}
