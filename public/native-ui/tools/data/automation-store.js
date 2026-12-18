import { getBudgetSnapshot } from './usage-model.js';

export const AUTOMATIONS_KEY = 'gentelella-desk-automations-v1';
export const metrics = {
  budget: 'Monthly budget used',
  requests: 'Monthly requests',
};

const initialState = JSON.stringify({
  rules: [
    { id: 'budget-watch', name: 'Budget watch', metric: 'budget', threshold: 75, enabled: true },
    { id: 'request-volume', name: 'Request volume', metric: 'requests', threshold: 40000, enabled: true },
  ],
  runs: [],
  flags: [],
});
let snapshot = initialState;
let observed;

const isMetric = value => value === 'budget' || value === 'requests';
const isThreshold = value => Number.isSafeInteger(value) && value >= 1;
const isTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const isDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isCondition = item => item && typeof item.name === 'string' && isMetric(item.metric) && isThreshold(item.threshold);
const isReading = item => isCondition(item) && typeof item.ruleId === 'string' && Number.isFinite(item.value);

function validState(state) {
  return Array.isArray(state?.rules) && state.rules.every(rule =>
    isCondition(rule) && typeof rule.id === 'string' && typeof rule.enabled === 'boolean') &&
    Array.isArray(state.flags) && state.flags.every(flag => isReading(flag) &&
      typeof flag.id === 'string' && isDay(flag.asOf) && isTime(flag.at) &&
      (flag.acknowledgedAt === null || isTime(flag.acknowledgedAt))) &&
    Array.isArray(state.runs) && state.runs.every(run => isTime(run?.at) && isDay(run.asOf) &&
      Array.isArray(run.checks) && run.checks.every(check => isReading(check) && typeof check.triggered === 'boolean'));
}

export function readAutomations() {
  try {
    const raw = window.localStorage.getItem(AUTOMATIONS_KEY);
    if (raw !== observed) {
      observed = raw;
      snapshot = raw && validState(JSON.parse(raw)) ? raw : initialState;
    }
  } catch (error) {
    if (error instanceof SyntaxError) snapshot = initialState;
  }
  return JSON.parse(snapshot);
}

async function change(update) {
  function write() {
    const state = readAutomations();
    update(state);
    snapshot = JSON.stringify(state);
    try {
      window.localStorage.setItem(AUTOMATIONS_KEY, snapshot);
      observed = snapshot;
    } catch { /* Continue in memory if this browser disables storage. */ }
    return state;
  }
  // Serialize actions from tabs that share the same local storage.
  if (navigator.locks?.request) return navigator.locks.request(AUTOMATIONS_KEY, write);
  return write();
}

function findRule(state, id) {
  const rule = state.rules.find(item => item.id === id);
  if (!rule) throw new Error('This rule is no longer available.');
  return rule;
}

export function saveRule({ id, name, metric, threshold }) {
  return change(state => {
    name = typeof name === 'string' ? name.trim() : '';
    if (!name || name.length > 72) throw new Error('Enter a rule name of up to 72 characters.');
    if (!isMetric(metric)) throw new Error('Select a supported metric.');
    if (!isThreshold(threshold)) throw new Error('Enter a positive whole number for the threshold.');
    if (id) Object.assign(findRule(state, id), { name, metric, threshold });
    else state.rules.push({ id: `rule-${state.rules.length + 1}`, name, metric, threshold, enabled: true });
  });
}

export function setRuleEnabled(id, enabled) {
  return change(state => {
    if (typeof enabled !== 'boolean') throw new Error('Choose a rule status.');
    findRule(state, id).enabled = enabled;
  });
}

export function runRules() {
  return change(state => {
    const enabled = state.rules.filter(rule => rule.enabled);
    if (!enabled.length) throw new Error('Enable a rule before starting a run.');
    const usage = getBudgetSnapshot();
    const at = new Date().toISOString();
    const values = { budget: usage.percentUsed, requests: usage.requests };
    const checks = enabled.map(rule => {
      const { id: ruleId, name, metric, threshold } = rule;
      const value = values[metric];
      const triggered = metric === 'budget'
        ? usage.spendMicros >= threshold * usage.budgetCents * 100
        : value >= threshold;
      const flagId = triggered ? [ruleId, usage.asOf, metric, threshold].join('/') : null;
      const check = { ruleId, name, metric, threshold, value, triggered, flagId };
      if (triggered && !state.flags.some(flag => flag.id === flagId)) {
        state.flags.unshift({ ...check, id: flagId, asOf: usage.asOf, at, acknowledgedAt: null });
      }
      return check;
    });
    state.runs.unshift({ at, asOf: usage.asOf, checks });
  });
}

export function acknowledgeFlag(id) {
  return change(state => {
    const flag = state.flags.find(item => item.id === id);
    if (!flag) throw new Error('This flag is no longer available.');
    if (!flag.acknowledgedAt) flag.acknowledgedAt = new Date().toISOString();
  });
}
