import { t } from '../core.js';
import { getLocale, formatNumber, formatPercent } from './locale-format.js';
import { formatMoney, getReport, normalizeFilters } from './sales-data.js';

export const questions = [
  'How many orders?',
  'Which channel led sales?',
  'What was the average order value?',
];

export function followUps({ channel, period, day }) {
  return [
    channel === 'all' ? 'What about Retail?' : 'And all channels?',
    period === 'week' ? 'And last week?' : 'And this week?',
    day ? 'For the whole week?' : 'Which day had the highest sales?',
  ];
}

// Match the complete localized prompt before entering the English query parser.
// Never rewrite what the visitor typed or the question saved in history.
function normalized(value) {
  return value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/^¿|[?.!؟]+$/g, '').replace(/\s+/g, ' ');
}

const supported = [
  ...questions, ...followUps({ channel: 'all', period: 'week' }), ...followUps({ day: true }),
  'Revenue', 'Order count', 'Average order value', 'Best sales day', 'Compare sales',
];

function subjectFor(question) {
  const subject = normalized(question);
  const match = supported.find(key => normalized(t(key)) === subject);
  return match ? normalized(match) : subject;
}

function changeText(cents) {
  if (!cents) return t('was unchanged');
  return t(cents > 0 ? 'rose by {amount}' : 'fell by {amount}', { amount: formatMoney(Math.abs(cents)) });
}

const shortDate = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });

function labelDate(date) {
  return shortDate.format(new Date(date));
}

function scope(report) {
  const { filters, start, end, channels } = report;
  const dates = filters.day ? t('on {date}', { date: labelDate(filters.day) })
    : t('from {start} to {end}', { start: labelDate(start), end: labelDate(end) });
  return `${t(filters.channel === 'all' ? 'all channels' : channels[0].label)} ${dates}`;
}

function orderCount(count) {
  return t(count === 1 ? '{number} order' : '{number} orders', { number: formatNumber(count) });
}

export function revenueAnswer(report, scoped = false) {
  if (!report.rows.length) {
    return {
      title: 'No orders in this selection',
      text: t('There are no matching orders for {scope}. Broaden the filters in the sales report to explore another comparison.', { scope: scope(report) }),
      hasEvidence: true,
    };
  }

  const { revenueCents, deltaCents, channels, filters } = report;
  const selection = scoped ? ` ${t('for {scope}', { scope: scope(report) })}` : '';
  let text = t('Revenue{selection} {change} against the previous period, reaching {amount} from {count}.', {
    selection, change: changeText(deltaCents), amount: formatMoney(revenueCents), count: orderCount(report.rows.length),
  });
  if (filters.channel === 'all' && deltaCents !== 0) {
    const ranked = [...channels].sort((a, b) => deltaCents > 0 ? b.deltaCents - a.deltaCents : a.deltaCents - b.deltaCents);
    const driver = ranked[0];
    text += ` ${t('{channel} made the largest contribution to the change. Its revenue {change}.', {
      channel: t(driver.label), change: changeText(driver.deltaCents),
    })}`;
  }
  return { title: 'Revenue comparison', text, hasEvidence: true, showChart: true };
}

function metricFor(subject) {
  if (/^((how|why) did (sales|revenue) (change|drop|fall|decline|increase|rise)( this period)?|what changed( in sales)?)$/.test(subject)) return 'revenue';
  if (/^(explain (this chart|the (sales|revenue) change)|compare (sales|revenue)( (by|across) periods?)?|summarize (sales|this report))$/.test(subject)) return 'revenue';
  if (/^((what (was|were|is|are)|how much) (the |our )?)?(total )?(revenue|sales)$/.test(subject)) return 'revenue';
  if (/^(which channel (led sales|performed best)|what (is|was) (the )?(top|best)( sales)? channel|top channel|compare (sales )?channels)$/.test(subject)) return 'channels';
  if (/^((what (is|was) (the |our )?)?average order (value|size)|aov)$/.test(subject)) return 'average';
  if (/^(how many orders( were there| did we (get|receive))?|order count|count (the )?orders)$/.test(subject)) return 'count';
  if (/^((which|what) day (had (the )?(highest|most) (sales|revenue)|performed best)|(what (was|is) (our |the )?)?(best|top|highest)( sales| revenue)? day)$/.test(subject)) return 'peak';
}

function metricAnswer(metric, report) {
  if (metric === 'count') {
    return {
      title: 'Order count',
      text: t('We recorded {count} for {scope} and {previous} in the previous period.', {
        count: orderCount(report.rows.length), scope: scope(report), previous: orderCount(report.previousRows.length),
      }),
      hasEvidence: true,
    };
  }
  if (!report.rows.length || metric === 'revenue') return revenueAnswer(report, true);
  if (metric === 'channels') {
    const top = [...report.channels].sort((a, b) => b.revenueCents - a.revenueCents)[0];
    const share = formatPercent(top.revenueCents / report.revenueCents, { minimumFractionDigits: 1 });
    const text = report.channels.length === 1
      ? t('Sales for {scope} totaled {amount}. Select all channels to compare channel rankings.', {
        scope: scope(report), amount: formatMoney(top.revenueCents),
      })
      : t('{channel} generated {amount}, or {share} of revenue for {scope}. Its revenue {change} against the previous period.', {
        channel: t(top.label), amount: formatMoney(top.revenueCents), share, scope: scope(report), change: changeText(top.deltaCents),
      });
    return { title: 'Sales by channel', text, hasEvidence: true, channel: top.key };
  }
  if (metric === 'average') {
    const average = Math.round(report.revenueCents / report.rows.length);
    return {
      title: 'Average order value',
      text: t('The average order was {average} for {scope}, calculated from {amount} in revenue across {count}.', {
        average: formatMoney(average), scope: scope(report), amount: formatMoney(report.revenueCents), count: orderCount(report.rows.length),
      }),
      hasEvidence: true,
    };
  }
  if (metric === 'peak') {
    const best = report.days.reduce((a, b) => a.revenueCents >= b.revenueCents ? a : b);
    const count = report.rows.filter(row => row.date === best.date).length;
    const lead = report.days.length === 1
      ? t('Only one day is selected for {scope}.', { scope: scope(report) })
      : t('For {scope}, revenue peaked on {date}.', { scope: scope(report), date: labelDate(best.date) });
    return {
      title: report.days.length === 1 ? 'Daily sales' : 'Best sales day',
      text: t('{lead} Sales totaled {amount} across {count}.', { lead, amount: formatMoney(best.revenueCents), count: orderCount(count) }),
      hasEvidence: true,
      filters: { ...report.filters, day: best.date },
    };
  }
}

// Only look up orders in the report's selected period, channel and day.
function orderAnswer(id, report) {
  const row = report.rows.find(order => order.id === id);
  if (!row) {
    return { title: 'Order not found', text: t('{id} is outside the results for {scope}. Try another report or search the orders table.', { id, scope: scope(report) }) };
  }
  const channel = report.channels.find(item => item.key === row.channel);
  return {
    title: t('Order {id}', { id: row.id }),
    text: t('{customer} ordered {quantity} × {product} on {date} through {channel}. The total was {amount}.', {
      customer: row.customer, quantity: formatNumber(row.quantity), product: row.product,
      date: labelDate(row.date), channel: t(channel.label), amount: formatMoney(row.amountCents),
    }),
    hasEvidence: true,
    orderId: row.id,
  };
}

const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const channelKeys = { online: 'online', 'online store': 'online', retail: 'retail', partner: 'partner', partners: 'partner', 'all channels': 'all' };

export function localAnswer(question, report, previous) {
  const last = previous?.answer;
  const subject = subjectFor(question);
  const filters = normalizeFilters(last?.filters || report.filters);
  const order = subject.match(/^(?:(?:show(?: me)?|find|look up|tell me about) )?(?:order )?(ord-\d+)$/);
  if (order) return { filters, ...orderAnswer(order[1].toUpperCase(), getReport(filters)) };

  // Remove only supported qualifiers. Anything left must match a known metric.
  const originalPeriod = filters.period;
  let weekday;
  const metricText = subject
    .replace(/^(?:and |what about |how about )/, '')
    .replace(/\b(?:(?:in|for|from|through) )?(?:the )?(online(?: store)?|retail|partners?|all channels|that channel)\b/, (_, channel) => {
      if (channel === 'that channel' && !last?.channel) return channel;
      filters.channel = channelKeys[channel] || last.channel;
      return '';
    })
    .replace(/\b(?:(?:in|for|during) )?(?:the )?(last|prior|previous|this|current) week\b/, (_, period) => {
      filters.period = ['this', 'current'].includes(period) ? 'week' : 'prior';
      return '';
    })
    .replace(/\b(?:for )?(?:the )?(whole|full) week\b/, () => {
      filters.day = '';
      return '';
    })
    .replace(/\b(?:on |for )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/, (_, day) => {
      weekday = weekdays.indexOf(day);
      return '';
    })
    .trim().replace(/\s+/g, ' ');
  const metric = !metricText && subject ? last?.metric || 'revenue' : metricFor(metricText);
  // A repeat ranking should compare the whole week, not just the previous winner.
  if (last?.metric === 'peak' && metric === 'peak') filters.day = '';
  if (weekday !== undefined || (filters.day && filters.period !== originalPeriod)) {
    const week = getReport({ period: filters.period });
    const index = weekday ?? (new Date(filters.day).getUTCDay() + 6) % 7;
    filters.day = week.days[index].date;
  }

  if (metric) {
    const selected = getReport(filters);
    const answer = metricAnswer(metric, selected);
    // A single-day result has no ranking. Keep that day on later channel changes.
    const nextMetric = metric === 'peak' && selected.filters.day ? 'revenue' : metric;
    if (answer) return { metric: nextMetric, filters: selected.filters, ...answer };
  }
  return {
    title: 'Insufficient data',
    text: t('Ask about revenue, the leading channel, average order value, order count, the best sales day or an order ID. Follow up with “What about Retail?” or “And last week?”'),
  };
}

// A connected service supplies text only. Source links always target the local report.
