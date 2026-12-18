// Shared by browser features and sales-data.js, which also runs in Node at build time.
export function getLocale(lang = globalThis.document?.documentElement.lang) {
  const language = lang?.toLowerCase().split('-')[0];
  return language === 'ar' ? 'ar-EG' : language === 'es' ? 'es-ES' : 'en-US';
}

// Keep raw values in stores, form controls and CSV files. Only format display values.
export function formatNumber(value, options) {
  return Number(value).toLocaleString(getLocale(), options);
}

export function formatUsd(dollars, options) {
  return formatNumber(dollars, { style: 'currency', currency: 'USD', ...options });
}

export function formatPercent(fraction, options) {
  return formatNumber(fraction, { style: 'percent', maximumFractionDigits: 1, ...options });
}

export function formatDate(value, options) {
  return new Intl.DateTimeFormat(getLocale(), options).format(new Date(value));
}
