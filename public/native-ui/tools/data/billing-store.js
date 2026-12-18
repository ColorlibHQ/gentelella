import { getLocale } from './locale-format.js';
import { getUsageReport, LATEST_DAY } from './usage-model.js';
import { readWorkspace } from './workspace-store.js';

export const AS_OF = LATEST_DAY;
export const BILLING_KEY = 'gentelella-desk-billing-v1';
export const PLANS = [
  { id: 'starter', name: 'Starter', seats: 10, requests: 50000, monthlyCents: 1900, annualCents: 19000 },
  { id: 'team', name: 'Team', seats: 20, requests: 50000, monthlyCents: 4900, annualCents: 49000 },
  { id: 'business', name: 'Business', seats: 50, requests: 200000, monthlyCents: 9900, annualCents: 99000 },
];

const currency = new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD' });
const dates = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'UTC' });
const requests = getUsageReport({ period: 'month' }).totals.requests;

export function money(cents) {
  return currency.format(cents / 100);
}

export function dateLabel(iso) {
  return dates.format(new Date(iso));
}

export function planFor(id) {
  return PLANS.find(plan => plan.id === id);
}

export function planPrice(id, cycle) {
  const plan = planFor(id);
  if (!plan || !['monthly', 'annual'].includes(cycle)) throw new Error('Choose a plan and billing cycle.');
  return cycle === 'annual' ? plan.annualCents : plan.monthlyCents;
}

export function readUsage() {
  const seats = readWorkspace().members.filter(member => member.status === 'active').length;
  return { seats, requests };
}

export function getPlanSnapshot() {
  const current = readRecord().changes.at(-1);
  return { plan: planFor(current?.planId ?? 'team'), ...readUsage() };
}

export function planBlocker(id, usage = readUsage()) {
  const plan = planFor(id);
  if (!plan) return 'Choose a plan.';
  if (usage.seats > plan.seats) return `Reduce active members to ${plan.seats} to switch to ${plan.name}.`;
  if (usage.requests > plan.requests) return `This month’s AI requests exceed the ${plan.name} limit.`;
  return '';
}

// Seed bills start on the first. All subsequent changes start on the usage report's demo date.
function shiftMonths(iso, months) {
  const date = new Date(iso);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

function quote(current, planId, cycle) {
  const priceCents = planPrice(planId, cycle);
  const end = Date.parse(current.renewal);
  const remainingDays = (end - Date.parse(AS_OF)) / 86400000;
  const periodDays = (end - Date.parse(current.date)) / 86400000;
  // Credit the unused share of the full period price, rounding only once to the nearest cent.
  const creditCents = current.balanceCents + Math.round(current.priceCents * remainingDays / periodDays);
  return {
    priceCents, creditCents,
    totalCents: Math.max(0, priceCents - creditCents),
    balanceCents: Math.max(0, creditCents - priceCents),
    renewal: shiftMonths(AS_OF, cycle === 'annual' ? 12 : 1),
  };
}

export function changeQuote(state, planId, cycle) {
  return quote(state.invoices[0], planId, cycle);
}

function invoiceId(date, sequence) {
  return `INV-${date.slice(0, 4)}-${String(sequence).padStart(3, '0')}`;
}

const seedInvoices = Array.from({ length: 14 }, (_, index) => {
  const date = shiftMonths(`${AS_OF.slice(0, 7)}-01`, index - 13);
  const priceCents = planPrice('team', 'monthly');
  return {
    id: invoiceId(date, Number(date.slice(5, 7))), date, renewal: shiftMonths(date, 1),
    workspace: 'Gentelella', planId: 'team', cycle: 'monthly', status: 'paid',
    priceCents, amountCents: priceCents, creditCents: 0, balanceCents: 0,
  };
});

// Keep only local choices. Recompute amounts from the fixed demo prices and dates on every read.
function billingState({ changes, revision, cancelAtEnd }) {
  const invoices = seedInvoices.map(invoice => ({ ...invoice }));
  let sequence = Number(AS_OF.slice(5, 7));
  for (const { planId, cycle, workspace } of changes) {
    const { totalCents, ...details } = quote(invoices.at(-1), planId, cycle);
    invoices.push({
      id: invoiceId(AS_OF, ++sequence), date: AS_OF, workspace, planId, cycle,
      status: 'paid', amountCents: totalCents, ...details,
    });
  }
  const { planId, cycle, renewal, balanceCents } = invoices.at(-1);
  return { planId, cycle, renewal, balanceCents, cancelAtEnd, revision, invoices: invoices.reverse() };
}

function validChange(change) {
  return planFor(change?.planId) && ['monthly', 'annual'].includes(change.cycle) &&
    typeof change.workspace === 'string' && change.workspace.trim() && change.workspace.length <= 80;
}

function readRecord(forWrite = false) {
  try {
    const data = JSON.parse(window.localStorage.getItem(BILLING_KEY));
    if (Array.isArray(data?.changes) && data.changes.every(validChange) &&
      typeof data.cancelAtEnd === 'boolean' && Number.isSafeInteger(data.revision) &&
      data.revision >= data.changes.length) return data;
  } catch (error) {
    // A failed read must never overwrite subscription changes we could not see.
    if (forWrite && !(error instanceof SyntaxError)) throw new Error('Could not access billing in browser storage.', { cause: error });
  }
  return { changes: [], revision: 0, cancelAtEnd: false };
}

export function readBilling() {
  return billingState(readRecord());
}

function save(state, edit) {
  const record = readRecord(true);
  if (JSON.stringify(state) !== JSON.stringify(billingState(record))) {
    throw new Error('Billing changed in another tab. Refresh and review your changes.');
  }
  edit(record);
  record.revision++;
  try {
    window.localStorage.setItem(BILLING_KEY, JSON.stringify(record));
  } catch {
    throw new Error('Could not save billing changes. Check browser storage and try again.');
  }
  return billingState(record);
}

export function changePlan(state, planId, cycle) {
  return save(state, record => {
    if (record.cancelAtEnd) throw new Error('Resume your subscription before changing plans.');
    if (state.planId === planId && state.cycle === cycle) throw new Error('This is your current plan.');
    planPrice(planId, cycle);
    const reason = planBlocker(planId);
    if (reason) throw new Error(reason);
    record.changes.push({ planId, cycle, workspace: readWorkspace().settings.name });
  });
}

export function setCancellation(state, cancelAtEnd) {
  return save(state, record => {
    if (typeof cancelAtEnd !== 'boolean' || cancelAtEnd === record.cancelAtEnd) {
      throw new Error('Choose a different renewal setting.');
    }
    record.cancelAtEnd = cancelAtEnd;
  });
}
