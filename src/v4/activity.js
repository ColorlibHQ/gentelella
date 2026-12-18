// Only the sample records have local read markers. A connected application
// supplies and manages its own records through the shell configuration.
const prefix = 'gentelella.activity.v1:';
const memory = new Set();

function isRead(id) {
  try {
    return localStorage.getItem(prefix + id) === '1';
  } catch {
    return memory.has(id);
  }
}

export function markSeen(records) {
  for (const id of records) {
    memory.add(id);
    try {
      localStorage.setItem(prefix + id, '1');
    } catch {
      /* Keep read status in this tab. */
    }
  }
  window.dispatchEvent(new Event('demo-activity'));
}

export function onActivity(callback) {
  window.addEventListener('demo-activity', callback);
  window.addEventListener('pageshow', callback);
  window.addEventListener('storage', event => {
    if (!event.key || event.key.startsWith(prefix)) {
      callback();
    }
  });
}

export function readActivity(items) {
  return items.map(item => ({ ...item, unread: item.unread && !isRead(item.id) }));
}

const notifications = [
  {
    id: 1,
    kind: 'info',
    cat: 'all',
    from: 'Stripe',
    text: 'Payment of $499.00 received from Acme Corp',
    time: '2 min ago',
    unread: true
  },
  {
    id: 2,
    kind: 'task',
    cat: 'reviews',
    from: 'GitHub',
    text: 'PR #248 ready for review on the analytics-pipeline repo',
    time: '14 min ago',
    unread: true
  },
  {
    id: 3,
    kind: 'alert',
    cat: 'all',
    from: 'Linear',
    text: 'GEN-128 marked as urgent — needs attention before EOD',
    time: '1 hour ago',
    unread: true
  },
  {
    id: 4,
    kind: 'mention',
    cat: 'mentions',
    from: 'Sarah K.',
    text: 'Mentioned you in a comment on "Q2 Marketing Campaign"',
    time: '2 hours ago',
    unread: true
  },
  {
    id: 5,
    kind: 'info',
    cat: 'all',
    from: 'Vercel',
    text: 'Deployment succeeded — gentelella-v4.vercel.app live in 28s',
    time: '3 hours ago',
    unread: false
  },
  {
    id: 6,
    kind: 'task',
    cat: 'reviews',
    from: 'GitHub',
    text: 'PR #246 was merged into main by Michael R.',
    time: '5 hours ago',
    unread: false
  },
  {
    id: 7,
    kind: 'mention',
    cat: 'mentions',
    from: 'Notion',
    text: 'You were mentioned in "Q2 OKRs" by Emily Wang',
    time: 'Yesterday',
    unread: false
  },
  {
    id: 8,
    kind: 'info',
    cat: 'all',
    from: 'Stripe',
    text: 'Subscription renewed — Pro plan $29 billed for May 2026',
    time: 'Yesterday',
    unread: false
  },
  {
    id: 9,
    kind: 'alert',
    cat: 'all',
    from: 'System',
    text: 'Scheduled maintenance window: April 30 02:00–04:00 UTC',
    time: '2 days ago',
    unread: false
  },
  {
    id: 10,
    kind: 'task',
    cat: 'reviews',
    from: 'Linear',
    text: 'GEN-129 assigned to you — fix table sort indicators',
    time: '2 days ago',
    unread: false
  },
  {
    id: 11,
    kind: 'mention',
    cat: 'mentions',
    from: 'Diego R.',
    text: 'Replied to your comment on "Customer feedback summary"',
    time: '3 days ago',
    unread: false
  },
  {
    id: 12,
    kind: 'info',
    cat: 'all',
    from: 'Notion',
    text: 'Page "API integration guide" was edited by Tom Hardy',
    time: '4 days ago',
    unread: false
  }
];

const messages = [
  {
    id: 'msg-1',
    from: 'Sarah K.',
    text: 'Re: Q1 design review',
    initials: 'SK',
    color: 'var(--primary)',
    time: '9:42 AM',
    unread: true
  },
  {
    id: 'msg-2',
    from: 'GitHub',
    text: 'PR #248 ready for review',
    initials: 'GH',
    color: 'var(--blue)',
    time: '8:14 AM',
    unread: true
  },
  {
    id: 'msg-3',
    from: 'Stripe',
    text: 'Your invoice is ready',
    initials: 'ST',
    color: 'var(--purple)',
    time: '7:30 AM',
    unread: true
  },
  {
    id: 'msg-4',
    from: 'Michael R.',
    text: 'Lunch tomorrow?',
    initials: 'MR',
    color: 'var(--yellow)',
    time: 'Yesterday',
    unread: false
  }
];

export function demoNotifications() {
  return readActivity(notifications);
}

export function demoMessages() {
  return readActivity(messages);
}
