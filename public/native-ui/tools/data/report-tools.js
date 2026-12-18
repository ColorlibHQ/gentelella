import { getLocale } from './locale-format.js';

export const label = (en, es, ar) => ({ es, ar })[document.documentElement.lang] || en;
export const number = value => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 2 }).format(value);
export const money = value => new Intl.NumberFormat(getLocale(), {
  style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
}).format(value);
export const total = (rows, field) => rows.reduce((sum, row) => sum + row[field], 0);
export const peak = (rows, field) => rows.reduce((best, row) => !best || best[field] < row[field] ? row : best, null);
export const month = n => new Intl.DateTimeFormat(getLocale(), { month: 'short', timeZone: 'UTC' }).format(Date.UTC(2026, n, 1));
export const all = () => label('All', 'Todos', 'الكل');

export function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function record(key, fallback) {
  try {
    const data = JSON.parse(read(key));
    if (Array.isArray(fallback)) return Array.isArray(data) ? data : fallback;
    return data && typeof data === 'object' && !Array.isArray(data) ? data : fallback;
  } catch { return fallback; }
}

export function choice(value, options) {
  return options.some(([id]) => id === value) ? value : options[0][0];
}

export function persist(key, value) {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    return true;
  } catch { return false; }
}

// Quote every field. Treat formula-like labels from browser storage as text.
export function reportCsv({ columns, rows }) {
  function cell(value) {
    const text = String(value);
    const prefix = /^\s*[=@+-]/.test(text) ? "'" : '';
    return `"${prefix}${text.replaceAll('"', '""')}"`;
  }
  return [columns, ...rows.map(row => row.cells)].map(row => row.map(cell).join(',')).join('\r\n');
}
