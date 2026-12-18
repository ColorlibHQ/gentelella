import {
  t,
  el,
  link,
  row,
  grid,
  button,
  card,
  metric,
  field,
  muted,
  table,
  url,
  params,
  dialog,
  csv
} from './core.js';
import * as store from './data/billing-store.js';
import { reveal } from './links.js';

function amounts(invoice) {
  const values = [
    ['Plan price', invoice.priceCents],
    ['Unused credit', invoice.creditCents],
    ['Credit balance', invoice.balanceCents],
    ['Amount due', invoice.totalCents ?? invoice.amountCents]
  ];
  return el(
    'div',
    'tool-stack',
    ...values.map(([label, amount]) =>
      el('div', 'tool-item', muted(label), el('strong', '', store.money(amount)))
    )
  );
}

function openInvoice(item) {
  const paper = card(
    item.id,
    el('strong', '', item.workspace),
    muted(store.dateLabel(item.date)),
    row(store.planFor(item.planId).name, muted(item.cycle), muted(item.status)),
    amounts(item),
    muted('Local preview. No charge.')
  );
  dialog(
    'Invoice',
    el(
      'div',
      'tool-stack',
      paper,
      button('Print invoice', () => window.print(), true)
    ),
    'invoice-preview'
  );
}

export function render({ content, actions, render }) {
  const state = store.readBilling();
  const snapshot = store.getPlanSnapshot();
  const cycle = field(
    'Billing cycle',
    'cycle',
    params.get('cycle') === 'annual'
      ? 'annual'
      : params.get('cycle') === 'monthly'
        ? 'monthly'
        : state.cycle,
    [
      ['monthly', 'Monthly'],
      ['annual', 'Annual']
    ]
  );
  cycle.addEventListener('change', event => {
    params.set('cycle', event.target.value);
    history.replaceState(null, '', '?' + params);
    render();
  });
  const value = cycle.querySelector('select').value;
  const plans = store.PLANS.map(plan => {
    const current = state.planId === plan.id && state.cycle === value;
    const quote = store.changeQuote(state, plan.id, value);
    const reason =
      snapshot.seats > plan.seats
        ? 'Too many active members'
        : snapshot.requests > plan.requests
          ? 'Request limit exceeded'
          : '';
    const action = button(
      current ? 'Current plan' : 'Choose plan',
      () => {
        const modal = dialog(
          plan.name,
          el(
            'div',
            'tool-stack',
            row(muted(value), muted('Local preview. No charge.')),
            amounts(quote),
            muted(t('Renews on') + ' ' + store.dateLabel(quote.renewal)),
            button(
              'Confirm',
              () => {
                store.changePlan(state, plan.id, value);
                modal.close();
                return render();
              },
              true
            )
          )
        );
      },
      !current
    );
    action.disabled = current || state.cancelAtEnd || Boolean(reason);
    return card(
      plan.name,
      el('strong', 'tool-metric', store.money(quote.priceCents)),
      muted(
        plan.seats +
          ' ' +
          t('Seats') +
          ' · ' +
          plan.requests.toLocaleString(document.documentElement.lang) +
          ' ' +
          t('Requests')
      ),
      action,
      reason ? muted(reason) : null
    );
  });
  const renew = state.cancelAtEnd ? 'Resume subscription' : 'Cancel renewal';
  const date = store.dateLabel(state.renewal);
  const control = button(renew, () => {
    const modal = dialog(
      renew,
      el(
        'div',
        'tool-stack',
        muted(t(state.cancelAtEnd ? 'Renews on' : 'Access ends on') + ' ' + date),
        muted('Local preview. No charge.'),
        button(
          'Confirm',
          () => {
            store.setCancellation(state, !state.cancelAtEnd);
            modal.close();
            return render();
          },
          true
        )
      )
    );
  });
  actions.prepend(link('Team settings', url('team')), link('Usage', url('usage')));
  const search = field('Search invoices', 'invoice-search', '', 'search');
  const results = el('div');
  function filter() {
    const query = search.querySelector('input').value.trim().toLowerCase();
    const list = state.invoices.filter(item =>
      [
        item.id,
        item.date,
        item.planId,
        item.workspace,
        t(item.status),
        store.money(item.amountCents)
      ]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
    results.replaceChildren(
      table(
        ['Invoice', 'Date', 'Plan', 'Amount', 'Status', 'Actions'],
        list.map(item => [
          item.id,
          store.dateLabel(item.date),
          store.planFor(item.planId).name,
          store.money(item.amountCents),
          t(item.status),
          row(
            button('View invoice', () => openInvoice(item)),
            button('Download', () =>
              csv(item.id, [
                ['Invoice', 'Date', 'Plan', 'Amount'],
                [item.id, item.date, item.planId, store.money(item.amountCents)]
              ])
            )
          )
        ])
      )
    );
    const invoices = results.querySelector('table');
    invoices.setAttribute('aria-label', t('Invoices'));
    const headers = invoices.tHead.rows[0].cells;
    for (const tr of invoices.tBodies[0].rows) {
      // The final cell holds the actions. A single cell is the empty state.
      for (let i = 0; i < tr.cells.length - 1; i++) {
        tr.cells[i].dataset.heading = headers[i].textContent;
      }
    }
  }
  search.addEventListener('input', filter);
  filter();
  content.append(
    grid(
      metric('Current plan', snapshot.plan.name, state.cycle),
      metric('Seats', snapshot.seats + ' / ' + snapshot.plan.seats),
      metric('Credit balance', store.money(state.balanceCents))
    ),
    card(
      '',
      row(
        cycle,
        muted(t(state.cancelAtEnd ? 'Access ends on' : 'Renews on') + ' ' + date),
        control
      ),
      muted('Local preview. No charge.')
    ),
    grid(...plans),
    card('Invoices', search, results)
  );
  const index = state.invoices.findIndex(item => item.id === params.get('invoice'));
  if (index >= 0) reveal(results.querySelectorAll('tbody tr')[index]);
}
