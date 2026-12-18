// The same controller runs in the preview and in the downloaded document.
// Keep this function self-contained. User data lives in DOM text and attributes.
export function activate(widget) {
  const find = selector => widget.querySelector(selector);
  const items = selector => [...widget.querySelectorAll(selector)];
  const output = find('output');
  const locale = { ar: 'ar-EG', es: 'es-ES' }[document.documentElement.lang] || 'en-US';
  const usd = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
  const value = name => find('[name=' + name + ']').valueAsNumber;
  const kind = widget.dataset.widget;
  if (kind === 'countdown') {
    const end = Date.parse(find('time').dateTime + 'T00:00:00');
    function tick() {
      const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const days = Math.floor(remaining / 86400);
      const clock = [3600, 60, 1]
        .map((step, index) =>
          String(Math.floor(remaining / step) % (index ? 60 : 24)).padStart(2, '0')
        )
        .join(':');
      output.textContent = remaining
        ? days + ' ' + output.dataset.days + ' · ' + clock
        : output.dataset.finished;
      if (remaining)
        setTimeout(() => {
          if (widget.isConnected) tick();
        }, 1000);
    }
    tick();
  }
  if (kind === 'tabs') {
    const buttons = items('button');
    const pages = items('.pb-pane');
    function select(index) {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
      pages.forEach((page, i) => {
        page.hidden = index !== i;
      });
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
    select(0);
  }
  if (kind === 'form') {
    find('form').addEventListener('submit', event => {
      event.preventDefault();
      output.hidden = false;
    });
  }
  if (kind === 'poll') {
    const buttons = items('button');
    const scores = buttons.map(() => 0);
    const results = items('output');
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => {
        scores[index]++;
        const total = scores.reduce((sum, score) => sum + score, 0);
        const percent = new Intl.NumberFormat(locale, { style: 'percent' });
        items('progress').forEach((meter, i) => {
          meter.max = total;
          meter.value = scores[i];
          results[i].textContent = scores[i] + ' · ' + percent.format(scores[i] / total);
        });
      });
    });
  }
  if (kind === 'lookup') {
    const rows = items('tbody tr');
    find('input').addEventListener('input', event => {
      const match = event.target.value.trim().toLocaleLowerCase(locale);
      for (const row of rows) {
        row.hidden = ![...row.cells].some(cell =>
          cell.textContent.toLocaleLowerCase(locale).includes(match)
        );
      }
      output.hidden = rows.some(row => !row.hidden);
    });
  }
  if (kind === 'invoice' || kind === 'budget' || kind === 'goal') {
    function calculate() {
      if (items('input').some(input => !input.validity.valid)) {
        output.textContent = '—';
        find('progress')?.removeAttribute('value');
        return;
      }
      if (kind === 'invoice') {
        const cents = Math.round(value('price') * 100) * value('quantity');
        const tax = Math.round((cents * value('tax')) / 100);
        output.textContent = usd.format((cents + tax) / 100);
        return;
      }
      const meter = find('progress');
      const current = value('current');
      const target = value('target');
      meter.max = target;
      meter.value = current;
      output.textContent =
        kind === 'goal'
          ? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(
              current / target
            )
          : usd.format(target - current);
    }
    widget.addEventListener('input', calculate);
    calculate();
  }
}

const snapshots = new WeakMap();

export function interactive(node, kind) {
  node.dataset.widget = kind;
  activate(node);
  // Never serialize form entries, votes, searches or edits from the preview.
  snapshots.set(node, node.cloneNode(true));
  return node;
}

export function snapshot(preview) {
  const copy = preview.cloneNode(true);
  const originals = preview.querySelectorAll('[data-widget]');
  copy.querySelectorAll('[data-widget]').forEach((widget, index) => {
    widget.replaceWith(snapshots.get(originals[index]).cloneNode(true));
  });
  return copy;
}
