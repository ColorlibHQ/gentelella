import { getLocale } from './locale-format.js';
// Sample usage and USD per million tokens for fictional models. Money stays in
// integer microdollars until presentation (1 USD/M tokens = 1 microdollar/token).
export const MODELS = [
  { id: 'aster-mini', name: 'Aster Mini', inputRate: 1, outputRate: 4 },
  { id: 'aster-core', name: 'Aster Core', inputRate: 3, outputRate: 12 },
  { id: 'aster-reason', name: 'Aster Reason', inputRate: 6, outputRate: 24 },
];

export const LATEST_DAY = '2026-12-10';
const dayMs = 86400000;

function offsetDay(day, offset) {
  return new Date(Date.parse(day) + offset * dayMs).toISOString().slice(0, 10);
}

const monthStart = `${LATEST_DAY.slice(0, 7)}-01`;
const previousMonthEnd = offsetDay(monthStart, -1);
const previousMonthStart = `${previousMonthEnd.slice(0, 7)}-01`;
export const PERIODS = [
  { id: '7d', label: 'Last 7 days', start: offsetDay(LATEST_DAY, -6), end: LATEST_DAY },
  { id: '30d', label: 'Last 30 days', start: offsetDay(LATEST_DAY, -29), end: LATEST_DAY },
  { id: 'month', label: 'Month to date', start: monthStart, end: LATEST_DAY },
  { id: 'previous-month', label: 'Previous month', start: previousMonthStart, end: previousMonthEnd },
];

const sampleTraffic = {
  'aster-mini': { requests: 52, input: 40000, output: 10000, batchesByWeekday: [19, 47, 51, 60, 53, 42, 23] },
  'aster-core': { requests: 20, input: 30000, output: 10000, batchesByWeekday: [14, 33, 37, 32, 44, 35, 18] },
  'aster-reason': { requests: 8, input: 50000, output: 10000, batchesByWeekday: [4, 12, 14, 11, 16, 9, 6] },
};

function buildRecords() {
  const records = [];
  const firstDay = Date.parse(previousMonthStart);
  const lastDay = Date.parse(LATEST_DAY);
  for (let time = firstDay, day = 0; time <= lastDay; time += dayMs, day++) {
    const utc = new Date(time);
    const date = utc.toISOString().slice(0, 10);
    for (const model of MODELS) {
      const traffic = sampleTraffic[model.id];
      const batches = traffic.batchesByWeekday[utc.getUTCDay()] + Math.floor(day / 7);
      const inputTokens = traffic.input * batches;
      const outputTokens = traffic.output * batches;
      records.push({
        date, model: model.id, requests: traffic.requests * batches, inputTokens, outputTokens,
        tokens: inputTokens + outputTokens,
        costMicros: inputTokens * model.inputRate + outputTokens * model.outputRate,
      });
    }
  }
  return records;
}

const records = buildRecords();

function emptyMetrics() {
  return { requests: 0, inputTokens: 0, outputTokens: 0, tokens: 0, costMicros: 0 };
}

function addMetrics(total, record) {
  total.requests += record.requests;
  total.inputTokens += record.inputTokens;
  total.outputTokens += record.outputTokens;
  total.tokens += record.tokens;
  total.costMicros += record.costMicros;
}

export function getUsageReport(filters = {}) {
  const range = PERIODS.find(item => item.id === filters?.period) || PERIODS[0];
  const model = MODELS.find(item => item.id === filters?.model)?.id || 'all';
  const totals = emptyMetrics();
  const daily = new Map();
  const byModel = new Map();
  for (const item of MODELS) {
    if (model === 'all' || model === item.id) {
      byModel.set(item.id, { id: item.id, name: item.name, ...emptyMetrics() });
    }
  }
  for (const record of records) {
    if (record.date < range.start || record.date > range.end || !byModel.has(record.model)) continue;
    if (!daily.has(record.date)) daily.set(record.date, { date: record.date, ...emptyMetrics() });
    addMetrics(totals, record);
    addMetrics(daily.get(record.date), record);
    addMetrics(byModel.get(record.model), record);
  }
  return {
    period: range.id, model, start: range.start, end: range.end, totals,
    daily: [...daily.values()], byModel: [...byModel.values()],
  };
}

const usd = new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD' });

export function formatCost(costMicros) {
  return usd.format(costMicros / 1000000);
}

const defaultBudgetCents = 25000;
const maxBudgetCents = 100000000;
const budgetStorageKey = 'gentelella-desk-usage-monthly-budget-cents-v1';
let budgetCents = defaultBudgetCents;
let observedBudget;

function readBudget() {
  try {
    const raw = window.localStorage.getItem(budgetStorageKey);
    if (raw !== observedBudget) {
      observedBudget = raw;
      const cents = Number(raw);
      budgetCents = /^\d+$/.test(raw) && Number.isSafeInteger(cents) && cents > 0 && cents <= maxBudgetCents
        ? cents : defaultBudgetCents;
    }
  } catch {
    // When storage is unavailable, the current page can still edit the budget.
  }
  return budgetCents;
}

const monthlyUsage = getUsageReport({ period: 'month' }).totals;

export function getBudgetSnapshot() {
  const cents = readBudget();
  return {
    month: LATEST_DAY.slice(0, 7), asOf: LATEST_DAY, budgetCents: cents,
    spendMicros: monthlyUsage.costMicros, percentUsed: monthlyUsage.costMicros / (cents * 10000) * 100,
    requests: monthlyUsage.requests, tokens: monthlyUsage.tokens,
  };
}

export function saveBudget(dollars) {
  const value = typeof dollars === 'string' || typeof dollars === 'number' ? String(dollars).trim() : '';
  const cents = Math.round(Number(value) * 100);
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value) || !Number.isSafeInteger(cents) || cents < 1 || cents > maxBudgetCents) {
    throw new Error('Enter a budget from $0.01 to $1,000,000 with up to two decimal places.');
  }

  // Observe the stored value before editing so a denied write still leaves a
  // usable in-memory budget until a different stored value arrives.
  readBudget();
  budgetCents = cents;
  try {
    window.localStorage.setItem(budgetStorageKey, String(cents));
    observedBudget = String(cents);
  } catch {
    // Keep this budget in memory for the rest of the page session.
  }
  window.dispatchEvent(new Event('usage-budget-change'));
  return getBudgetSnapshot();
}
