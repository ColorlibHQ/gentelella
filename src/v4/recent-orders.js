// Local search covers the five visible examples. Only the status is passed
// to the Orders page, so customer and product names stay out of URLs.
export function initRecentOrders() {
  const panel = document.getElementById('recent-orders');
  if (!panel || panel.dataset.ready) {
    return;
  }
  panel.dataset.ready = 'true';

  const search = panel.querySelector('input[type="search"]');
  const status = panel.querySelector('select');
  const summary = panel.querySelector('#recent-summary');
  const orders = panel.querySelector('#all-orders');
  const clear = panel.querySelector('[data-clear]');
  const rows = [...panel.querySelectorAll('tbody tr')].map(row => ({
    row,
    terms: [...row.cells].slice(0, 3).map(cell => cell.textContent.trim().toLowerCase()),
    amount: Number(row.cells[3].textContent.replace(/[$,]/g, '')),
    status: row.cells[4].dataset.status
  }));

  function update() {
    const term = search.value.trim().toLowerCase();
    let count = 0;
    let amount = 0;
    for (const item of rows) {
      item.row.hidden =
        (status.value !== '' && item.status !== status.value) ||
        !item.terms.some(text => text.includes(term));
      if (!item.row.hidden) {
        count++;
        amount += item.amount;
      }
    }
    summary.textContent = count
      ? count + ' of ' + rows.length + ' · $' + amount.toLocaleString('en-US') + ' in orders'
      : 'No matches. Clear filters to see all recent orders.';
    orders.href = status.value
      ? 'orders.html?status=' + encodeURIComponent(status.value)
      : 'orders.html';
    orders.textContent = status.value
      ? 'All ' + status.value.toLowerCase() + ' orders →'
      : 'All orders →';
    const lang = document.documentElement.lang;
    if (lang === 'ar' || lang === 'es') {
      const price = new Intl.NumberFormat(lang, {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0
      }).format(amount);
      const n = new Intl.NumberFormat(lang);
      const orderCount =
        n.format(count) + (lang === 'ar' ? ' من ' : ' de ') + n.format(rows.length);
      const noMatches = lang === 'ar' ? 'لا توجد طلبات مطابقة' : 'No hay resultados';
      summary.textContent = count ? orderCount + ' · ' + price : noMatches;
      orders.textContent = lang === 'ar' ? 'عرض الطلبات ←' : 'Ver pedidos →';
    }
    clear.disabled = !search.value && !status.value;
  }

  // Keep the five demo rows available for the sales analyst without saving typed queries.
  const key = 'gentelella.order-status.v1';
  const snapshot = rows.map(({ row, amount, status }) => ({
    id: row.cells[0].textContent.trim().replace(/^#/, ''),
    customer: row.cells[1].querySelector('.cell-strong').textContent.trim(),
    product: row.cells[2].textContent.trim(),
    amount,
    status
  }));
  function publish() {
    try {
      localStorage.setItem(key, status.value);
      localStorage.setItem(
        'gentelella.dashboard.v1',
        JSON.stringify({ filter: status.value, rows: snapshot })
      );
    } catch {
      /* Local filtering still works. */
    }
  }

  function restore() {
    try {
      const saved = localStorage.getItem(key);
      status.value = rows.some(item => item.status === saved) ? saved : '';
    } catch {
      /* Keep selection in memory. */
    }
    update();
  }

  window.addEventListener('legacychange', update);
  search.addEventListener('input', update);
  status.addEventListener('change', () => {
    update();
    publish();
  });
  clear.addEventListener('click', () => {
    search.value = '';
    status.value = '';
    update();
    publish();
    search.focus();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      restore();
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      restore();
    }
  });
  restore();
  publish();

  const requested = new URLSearchParams(location.search).get('order');
  const matched = rows.find(({ row }) => row.cells[0].textContent.trim() === '#' + requested)?.row;
  if (matched) {
    // A direct link overrides the view only. Keep the saved status filter.
    status.value = '';
    search.value = '#' + requested;
    update();
    matched.tabIndex = -1;
    matched.classList.add('selected');
    requestAnimationFrame(() => {
      matched.focus({ preventScroll: true });
      matched.scrollIntoView({ block: 'center' });
    });
    panel.addEventListener('input', () => matched.classList.remove('selected'), { once: true });
  }
}
