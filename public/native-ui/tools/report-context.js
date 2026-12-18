export const dashboardFilters = view => ({ scope: view.selected, ...view.context });

// Detect a change even when no aggregate totals changed. Keep row data out of share URLs.
export function snapshot(view) {
  const source = JSON.stringify(
    view.rows.map(entry => entry.cells || [entry.id, entry.amountCents])
  );
  let hash = 0;
  for (let i = 0; i < source.length; i++) hash = (Math.imul(hash, 31) + source.charCodeAt(i)) | 0;
  return { stamp: hash.toString(36), language: document.documentElement.lang };
}

export function changed(view, saved) {
  if (!saved?.stamp) return '';
  const current = snapshot(view);
  if (saved.language !== current.language) return 'Figures refreshed for the current language.';
  return current.stamp === saved.stamp ? '' : 'The records changed. Figures have been refreshed.';
}
