export const MAIL_USER = Object.freeze({ name: 'John Doe', email: 'john@gentelella.example' });

// The inbox and its reader use the same sample conversations.
const examples = [
  ['launch', 'Sara Kim', 'sara.kim@northwind.com', '23T10:42', true, ['Work'],
    'Q2 launch plan — review before Thursday',
    'Hey John, here’s the revised Q2 launch plan. We have two open questions on pricing. Could you review the early access discount and confirm the launch date before Thursday?'],
  ['dependencies', 'Leo Reyes', 'leo@gentelella.example', '23T09:18', true, ['Team', 'Work'],
    'Dependency bump merged — all green',
    'Morning, John —\n\nJust pushed the dependency upgrade to master. The ten stale Dependabot PRs are closed and CI passed on the first run. FullCalendar moved a few CSS variables, so the dark-mode preview could use a visual pass.\n\nLet me know if you spot anything off in staging.\n\n— Leo'],
  ['invoice', 'Mira Doe', 'mira.doe@northwind.com', '23T08:05', true, ['Finance', 'Invoice'],
    'Invoice #INV-2026-104 ready for approval',
    'Your monthly invoice from Northwind Studio is ready. The total is $4,820.00, due May 7. Could you review the amount and confirm approval before the end of the month?'],
  ['brand', 'Anya Trent', 'anya@studio.io', '22T14:00', false, ['Work'], 'Re: Brand workshop notes',
    'Thanks for sharing. I added a few comments on the secondary palette. Should we invite Marcus to review it before the next workshop?'],
  ['lisbon', 'Paolo Vega', 'p.vega@northwind.com', '22T09:00', true, ['Travel'], 'Lisbon meetup — confirmed venue',
    'The rooftop venue is confirmed for May 22. It has room for 80, full A/V, and space for the after-party until midnight. Please send me your estimated headcount.'],
  ['newsletter', 'Jess Choi', 'j.choi@studio.io', '21T11:00', false, ['Team'], 'Newsletter draft v3 — your edits welcome',
    'I incorporated the feedback from Friday’s review. Could you take a final pass on the founder note before we schedule the newsletter?'],
  ['statement', 'Finance Bot', 'finance@gentelella.example', '20T09:00', false, ['Finance'], 'March card statement available',
    'Your March card statement is ready. Total spend was $3,210.55 across 47 transactions. Auto-pay is scheduled for April 28.'],
  ['coffee', 'Rita Gomez', 'rita@northwind.com', '19T10:00', true, [], 'Coffee next week?',
    'Long time no chat! I’ll be in town Tuesday through Thursday and would love to grab coffee. Mornings work best for me.'],
  ['okrs', 'Notion · Shared', 'updates@notion.example', '18T09:00', false, [], '3 pages updated in "Q2 OKRs"',
    'Sara, Leo, and Mira made edits to the Q2 OKRs you follow. The product, growth, and operations teams have updated their progress for the week.'],
  ['pull-request', 'GitHub', 'notifications@github.example', '17T09:00', false, ['Work'], '[gentelella-desk] PR #482 merged into master',
    'The 2026 dashboard preview page was merged into master. One reviewer approved and CI passed all checks.'],
];

function incoming(id, name, email, body, date) {
  return { id, fromName: name, fromEmail: email, to: MAIL_USER.email, body, at: `2026-04-${date}:00.000Z`, outgoing: false };
}

export function sampleMail() {
  const threads = examples.map(([id, name, email, date, unread, labels, subject, body]) => ({
    id, subject, unread, archived: false, labels: [...labels],
    messages: [incoming(`sample-${id}`, name, email, body, date)],
  }));
  const conversation = threads.find(thread => thread.id === 'dependencies');
  conversation.messages.push(
    incoming('sample-dependencies-2', 'Sara Kim', 'sara.kim@northwind.com',
      'Looks great, Leo. I’ll handle the FullCalendar dark-mode pass today and ping when staging is ready.', '23T09:24'),
    incoming('sample-dependencies-3', 'Mira Doe', 'mira.doe@northwind.com',
      'Nice work — the bundle delta looks clean. Two small notes inline on the migration doc.', '23T09:36')
  );
  return threads;
}
