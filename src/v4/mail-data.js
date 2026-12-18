let nextId = 1;
const id = () => `msg-${nextId++}`;

/** @type {Array<Message>} */
export const seed = [
  // ── Inbox
  m({ folder: 'inbox', unread: true,  starred: true,  label: 'work',     from: 'Sarah K.',     fromEmail: 'sarah@design.co',     subject: 'Re: Q1 design review',          preview: "I've added comments to the figma file. The hero section…", body: "Hey,\n\nI've added comments to the figma file. The hero section needs a tighter type scale, and the donut on the dashboard could use a 2px border to lift it off the surface.\n\nLet me know what you think — I'm around all afternoon.\n\nSarah", time: '9:42 AM' }),
  m({ folder: 'inbox', unread: true,  starred: false, label: 'work',     from: 'GitHub',       fromEmail: 'noreply@github.com', subject: 'PR #248 ready for review',      preview: 'feat(dashboard): wire chart tabs to data source', body: 'Pull request #248 by @aigars is ready for your review.\n\nfeat(dashboard): wire chart tabs to data source\n\n3 files changed, 47 additions, 12 deletions.\n\nView on GitHub →', time: '8:14 AM' }),
  m({ folder: 'inbox', unread: true,  starred: false, label: 'work',     from: 'Stripe',       fromEmail: 'invoicing@stripe.com', subject: 'Your invoice is ready',         preview: 'Invoice #INV-04812 for $499.00 has been generated.', body: 'Invoice #INV-04812\nAmount: $499.00 USD\nDue: Apr 30, 2026\n\nView and pay invoice →\n\nThanks for using Stripe.', time: '7:30 AM' }),
  m({ folder: 'inbox', unread: false, starred: false, label: 'personal', from: 'Michael R.',   fromEmail: 'mike@somewhere.io', subject: 'Lunch tomorrow?',               preview: 'Hey, are you free for lunch tomorrow at the new place?', body: 'Hey,\n\nAre you free for lunch tomorrow at the new place on 4th?\n\n12:30 work?\n\n— Mike', time: 'Yesterday' }),
  m({ folder: 'inbox', unread: false, starred: true,  label: 'work',     from: 'Emily W.',     fromEmail: 'emily@design.co', subject: 'Sprint retro notes',            preview: "Posted the action items from yesterday's retro.", body: "Posted the retro notes — three action items:\n\n1. Move standup to 9:30 (was 9:00)\n2. Add a 'blocked' column to the board\n3. Pair up on the perf work\n\nLink in the channel.", time: 'Yesterday' }),
  m({ folder: 'inbox', unread: false, starred: false, label: 'work',     from: 'Linear',       fromEmail: 'notifications@linear.app', subject: 'You were assigned 3 issues',    preview: 'GEN-128, GEN-129, GEN-131 are now assigned to you.', body: 'Three issues assigned to you:\n\nGEN-128 · Wire empty state on file manager search\nGEN-129 · Fix focus trap on nested modals\nGEN-131 · Migrate icons.html to inline SVG\n\nView in Linear →', time: 'Tue' }),
  m({ folder: 'inbox', unread: false, starred: false, label: null,       from: 'Vercel',       fromEmail: 'updates@vercel.com', subject: 'Deployment succeeded',          preview: 'gentelella-v4.vercel.app deployed in 28s', body: 'Production deployment for gentelella-v4 succeeded.\n\nDuration: 28s\nCommit: e08f69c — Release 2.2.0 — fresh for 2026\n\nView deployment →', time: 'Tue' }),
  m({ folder: 'inbox', unread: false, starred: false, label: 'work',     from: 'Aigars S.',    fromEmail: 'aigars@colorlib.com', subject: 'Draft for landing copy',        preview: 'Take a look when you get a chance — happy to iterate.', body: 'First pass at the landing copy:\n\n> The free Bootstrap admin template, redesigned for 2026.\n> Fresh design system. Real ECharts. Real DataTables. Vite 8, vanilla JS, zero jQuery.\n\nHappy to iterate. — A.', time: 'Mon' }),
  m({ folder: 'inbox', unread: false, starred: false, label: null,       from: 'Notion',       fromEmail: 'team@notion.com', subject: 'Mentioned in Q2 OKRs',          preview: '@you was mentioned in the new Q2 OKRs document.', body: 'You were mentioned in:\n\nQ2 OKRs — 2026\n  > … @aigars to drive the v4 release and migration playbook.\n\nView document →', time: 'Apr 23' }),
  m({ folder: 'inbox', unread: false, starred: false, label: 'work',     from: 'Diego R.',     fromEmail: 'diego@research.co', subject: 'Customer feedback summary',     preview: 'Compiled the top 10 feature requests from interviews.', body: 'Compiled the top 10 feature requests from the last 12 customer interviews:\n\n1. Dark mode (8 mentions) ✓ shipped\n2. Mobile drawer (6) ✓ shipped\n3. Command palette (5) ✓ shipped\n4. Multi-tenant theming\n5. Print-friendly invoice\n…\n\nFull doc linked.', time: 'Apr 22' }),
  m({ folder: 'inbox', unread: false, starred: false, label: 'promotions', from: 'Figma',     fromEmail: 'team@figma.com', subject: '🎁 Your design tools, refreshed',  preview: 'New plugins, faster autosave, and AI features.', body: "Hi Aigars,\n\nWe shipped a bunch of stuff this month — autosave got 4× faster, plugins now run in a sandboxed worker, and our AI assist is in open beta.\n\nWhat's new →", time: 'Apr 20' }),
  m({ folder: 'inbox', unread: false, starred: false, label: 'urgent',   from: 'Security',     fromEmail: 'security@colorlib.com', subject: 'Action required: 2FA reset',     preview: 'Please confirm your 2FA codes have been backed up.', body: "We rotated the 2FA seed for your account on Apr 19.\n\nIf you haven't done so already, please confirm your backup codes are saved somewhere safe. Without them you may be locked out if you lose your device.\n\nReview backup codes →", time: 'Apr 19' }),

  // ── Sent
  m({ folder: 'sent', unread: false, starred: false, label: 'work',     from: 'Me',  to: 'sarah@design.co',  subject: 'Q1 design review',           preview: 'Sharing the figma link — comments welcome.', body: 'Hey Sarah,\n\nSharing the figma link for Q1. Annotated the open questions.\n\nLet me know if anything looks off.\n\n— A.', time: 'Yesterday' }),
  m({ folder: 'sent', unread: false, starred: false, label: 'work',     from: 'Me',  to: 'team@colorlib.com', subject: 'v4 release plan',             preview: 'Cutting the beta tag tomorrow if no blockers come in.', body: 'Quick update — cutting v4.0.0-beta.1 tomorrow morning unless something blocks. PR list and release notes in the doc.\n\n— A.', time: 'Mon' }),
  m({ folder: 'sent', unread: false, starred: false, label: 'personal', from: 'Me',  to: 'mike@somewhere.io', subject: 'Re: Lunch tomorrow?',         preview: '12:30 works for me. See you there.', body: '12:30 works. See you there.', time: 'Yesterday' }),

  // ── Drafts
  m({ folder: 'drafts', unread: false, starred: false, label: null,     from: 'Me', to: 'aigars@colorlib.com', subject: 'Re: Draft for landing copy',  preview: 'Two suggestions on the subhead — instead of …', body: "Two suggestions on the subhead:\n\n1. Lead with the year-anchor (\"redesigned for 2026\") earlier — it's the strongest signal.\n2. \"Real charts. Real tables.\" reads stronger as one beat.", time: 'Today' }),
  m({ folder: 'drafts', unread: false, starred: false, label: null,     from: 'Me', to: '',                    subject: '',                          preview: '', body: '', time: 'Today' }),
  m({ folder: 'drafts', unread: false, starred: false, label: null,     from: 'Me', to: 'diego@research.co',   subject: 'Re: Customer feedback summary', preview: '', body: '', time: 'Apr 22' }),

  // ── Trash
  m({ folder: 'trash', trashed: true, unread: false, starred: false, label: 'promotions', from: 'AppSumo',   fromEmail: 'deals@appsumo.com', subject: '90% off lifetime deals — today only', preview: 'Don\'t miss out…', body: 'Today only — 90% off our top admin templates and dashboards.\n\nUnsubscribe', time: 'Apr 18' })
];

/**
 * @typedef {Object} Message
 * @property {string} id
 * @property {'inbox' | 'sent' | 'drafts' | 'trash'} folder
 * @property {boolean} trashed
 * @property {boolean} unread
 * @property {boolean} starred
 * @property {string|null} label
 * @property {string} from
 * @property {string} [fromEmail]
 * @property {string} [to]
 * @property {string} subject
 * @property {string} preview
 * @property {string} body
 * @property {string} time
 */

function m(p) {
  return {
    id: id(),
    folder: p.folder,
    trashed: !!p.trashed,
    unread: !!p.unread,
    starred: !!p.starred,
    label: p.label || null,
    from: p.from,
    fromEmail: p.fromEmail || '',
    to: p.to || '',
    subject: p.subject || '(no subject)',
    preview: p.preview || '',
    body: p.body || '',
    time: p.time
  };
}


const storageKey = 'gentelella.demo.mail.v1';

export function message(fields) {
  const item = m(fields);
  // A deleted message must never reuse the source link of a previous one.
  item.id = 'local-' + Array.from(window.crypto.getRandomValues(new Uint32Array(3))).join('-');
  return item;
}

export function readMessages() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(data)) {
      return data.filter(item => item && typeof item.id === 'string' && /^(?:msg|local)-[0-9-]+$/.test(item.id)
        && ['inbox', 'sent', 'drafts', 'archive', 'trash'].includes(item.folder)
        && (!item.label || /^[a-z]+$/.test(item.label))
        && ['from', 'subject', 'preview', 'body', 'time'].every(field => typeof item[field] === 'string'));
    }
  } catch { /* Use the original sample inbox without local storage. */ }
  return seed.map(item => ({ ...item }));
}

export function saveMessages(messages) {
  localStorage.setItem(storageKey, JSON.stringify(messages));
}
