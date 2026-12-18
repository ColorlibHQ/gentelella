import { getLocale } from './locale-format.js';
// Three complete demo weeks give each selectable week a full comparison period.
// Keep dates in UTC and amounts in integer USD cents throughout the report.
export const CHANNELS = [
  { key: 'online', label: 'Online store' },
  { key: 'retail', label: 'Retail' },
  { key: 'partner', label: 'Partners' },
];

const WEEK_START = { week: '2026-11-30', prior: '2026-11-23' };
const WEEK_COUNTS = [
  { start: '2026-11-16', online: [4, 4, 3, 5, 6, 5, 3], retail: [2, 1, 2, 2, 3, 4, 3], partner: [1, 2, 1, 1, 2, 1, 0] },
  { start: WEEK_START.prior, online: [5, 6, 4, 7, 9, 6, 5], retail: [2, 2, 2, 2, 3, 4, 2], partner: [1, 2, 1, 1, 2, 1, 1] },
  { start: WEEK_START.week, online: [4, 3, 2, 3, 3, 2, 2], retail: [2, 2, 3, 2, 3, 4, 3], partner: [2, 2, 1, 1, 2, 1, 0] },
];

const PRODUCTS = [
  { name: 'Dashboard suite', cents: 24500 },
  { name: 'Theme license', cents: 8900 },
  { name: 'Support add-on', cents: 4900 },
  { name: 'Analytics bundle', cents: 18900 },
  { name: 'Icon library', cents: 3900 },
  { name: 'Source license', cents: 6500 },
  { name: 'Design kit', cents: 12500 },
];
const CUSTOMERS = [
  'Mira Chen', 'Samira Ali', 'Leo Park', 'Isla Martin', 'Theo Evans',
  'Rory Brooks', 'Cleo Walsh', 'Amir Khan', 'Jules Reed', 'Avery Quinn',
];
const PARTNERS = ['Fieldwork Studio', 'Forma Supply', 'Northside Goods', 'Common Room'];
const usd = new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD' });

export function formatMoney(cents) {
  return usd.format(cents / 100);
}

function offsetDate(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekDates(start) {
  return Array.from({ length: 7 }, (_, index) => offsetDate(start, index));
}

function buildOrders() {
  const orders = [];
  for (const week of WEEK_COUNTS) {
    for (let day = 0; day < 7; day++) {
      const date = offsetDate(week.start, day);
      for (const [channelIndex, { key }] of CHANNELS.entries()) {
        for (let index = 0; index < week[key][day]; index++) {
          const ordinal = orders.length;
          const product = PRODUCTS[(day + channelIndex + index) % PRODUCTS.length];
          const customer = key === 'partner' ? PARTNERS[ordinal % PARTNERS.length] : CUSTOMERS[ordinal % CUSTOMERS.length];
          const quantity = key === 'partner' ? 3 : 1 + (index % 2);
          orders.push({
            id: `ORD-${10400 + ordinal}`, date, channel: key, customer, product: product.name,
            quantity, unitPriceCents: product.cents, amountCents: quantity * product.cents,
          });
        }
      }
    }
  }
  return orders.reverse();
}

const ORDERS = buildOrders();

export function normalizeFilters(input = {}) {
  const values = input instanceof URLSearchParams ? Object.fromEntries(input) : (input || {});
  const period = values.period === 'prior' ? 'prior' : 'week';
  const channel = CHANNELS.some(({ key }) => key === values.channel) ? values.channel : 'all';
  const day = weekDates(WEEK_START[period]).includes(values.day) ? values.day : '';
  return { period, channel, day };
}

export function salesUrl(page, input) {
  const { period, channel, day } = normalizeFilters(input);
  const params = new URLSearchParams();
  if (period !== 'week') params.set('period', period);
  if (channel !== 'all') params.set('channel', channel);
  if (day) params.set('day', day);
  const query = params.toString();
  return query ? `${page}?${query}` : page;
}

function sumSales(rows) {
  return rows.reduce((total, row) => total + row.amountCents, 0);
}

function compare(rows, previousRows) {
  const revenueCents = sumSales(rows);
  const previousRevenueCents = sumSales(previousRows);
  return { revenueCents, previousRevenueCents, deltaCents: revenueCents - previousRevenueCents };
}

export function getReport(input) {
  const filters = normalizeFilters(input);
  const start = WEEK_START[filters.period];
  const end = offsetDate(start, 6);
  const previousStart = offsetDate(start, -7);
  const previousEnd = offsetDate(end, -7);
  const dates = filters.day ? [filters.day] : weekDates(start);
  const previousDates = dates.map(date => offsetDate(date, -7));
  const channelRows = ORDERS.filter(row => filters.channel === 'all' || row.channel === filters.channel);
  const rows = channelRows.filter(row => dates.includes(row.date));
  const previousRows = channelRows.filter(row => previousDates.includes(row.date));
  const totals = compare(rows, previousRows);
  const days = dates.map((date, index) => ({
    date, previousDate: previousDates[index],
    ...compare(rows.filter(row => row.date === date), previousRows.filter(row => row.date === previousDates[index])),
  }));
  const channels = CHANNELS.filter(({ key }) => filters.channel === 'all' || key === filters.channel).map(channel => ({
    ...channel,
    ...compare(rows.filter(row => row.channel === channel.key), previousRows.filter(row => row.channel === channel.key)),
  }));
  return {
    filters, start, end, previousStart, previousEnd, rows, previousRows, ...totals, days, channels,
    deltaPercent: totals.previousRevenueCents ? totals.deltaCents / totals.previousRevenueCents * 100 : null,
  };
}
