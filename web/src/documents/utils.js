import { DOC_TYPES } from './types.js';

export const typeOf = (id) => DOC_TYPES.find((t) => t.id === id) || DOC_TYPES[DOC_TYPES.length - 1];

export function sortDocs(docs) {
  return [...docs].sort((a, b) => `${a.date || '9999'}${a.time || ''}`.localeCompare(`${b.date || '9999'}${b.time || ''}`));
}

export function groupDocs(docs) {
  return DOC_TYPES.map((t) => ({ ...t, docs: sortDocs(docs.filter((d) => typeOf(d.type).id === t.id)) })).filter((g) => g.docs.length);
}

export function fmtDocDate(date, time) {
  if (!date) return time || '';
  const [y, m, d] = date.split('-').map(Number);
  const s = new Date(y, m - 1, d).toLocaleDateString('hu-HU', { month: 'long', day: 'numeric', weekday: 'long' });
  return time ? `${s} · ${time}` : s;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { return document.execCommand('copy'); } finally { ta.remove(); }
    } catch { return false; }
  }
}
