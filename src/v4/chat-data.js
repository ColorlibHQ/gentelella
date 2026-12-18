export const conversations = [
  {
    id: 1,
    name: 'Sarah Kowalski',
    initials: 'SK',
    color: 'primary',
    preview: 'Can you take a look at the design?',
    time: '4m',
    unread: 2,
    online: true
  },
  {
    id: 2,
    name: 'Michael Reyes',
    initials: 'MR',
    color: 'blue',
    preview: 'Lunch tomorrow at noon?',
    time: '32m',
    unread: 1,
    online: true
  },
  {
    id: 3,
    name: 'Design Team',
    initials: 'DT',
    color: 'purple',
    preview: 'Emily: Updated the timeline',
    time: '1h',
    unread: 0,
    online: false,
    group: true
  },
  {
    id: 4,
    name: 'Emily Wang',
    initials: 'EW',
    color: 'yellow',
    preview: 'Sprint retro notes posted',
    time: '2h',
    unread: 0,
    online: false
  },
  {
    id: 5,
    name: 'Diego Reyes',
    initials: 'DR',
    color: 'green',
    preview: 'Customer feedback summary ready',
    time: 'Mon',
    unread: 0,
    online: true
  },
  {
    id: 6,
    name: 'Mark Kim',
    initials: 'MK',
    color: 'red',
    preview: 'PR #248 ready for review',
    time: 'Mon',
    unread: 0,
    online: false
  },
  {
    id: 7,
    name: 'Lina Park',
    initials: 'LP',
    color: 'cyan',
    preview: 'Campaign metrics for Q1',
    time: 'Sun',
    unread: 0,
    online: false
  },
  {
    id: 8,
    name: 'Yuki Tanaka',
    initials: 'YT',
    color: 'azure',
    preview: 'Translation files ready',
    time: 'Fri',
    unread: 0,
    online: true
  }
];

export const threads = {
  1: [
    {
      from: 'them',
      text: 'Hey! Just shared the latest design exploration in Figma — can you take a look?',
      time: 'Today · 9:42'
    },
    {
      from: 'them',
      text: 'Specifically interested in your take on the dashboard density.',
      time: 'Today · 9:42'
    },
    { from: 'me', text: 'On it — opening now.', time: 'Today · 9:48' },
    {
      from: 'me',
      text: 'I think the stat cards are a bit dense at 768px. Want to try a 2-up layout there instead of 3?',
      time: 'Today · 9:51'
    },
    { from: 'them', text: "Yes good call. I'll push an update later today.", time: 'Today · 9:53' },
    { from: 'them', text: 'Can you take a look at the design?', time: 'Today · 11:14' }
  ],
  2: [{ from: 'them', text: 'Lunch tomorrow at noon?', time: 'Today · 10:32' }],
  3: [
    {
      from: 'them',
      text: 'Emily: Updated the timeline based on the dependencies discussion',
      time: 'Today · 8:30'
    },
    {
      from: 'them',
      text: 'Sarah: Looks good — I added the design review milestones',
      time: 'Today · 8:45'
    }
  ],
  4: [{ from: 'them', text: 'Sprint retro notes posted in Notion', time: 'Today · 7:20' }],
  5: [
    {
      from: 'them',
      text: 'Compiled the customer feedback summary — top 10 feature requests',
      time: 'Mon · 16:00'
    },
    { from: 'me', text: 'Excellent, will read tonight.', time: 'Mon · 17:12' }
  ],
  6: [
    { from: 'them', text: 'PR #248 ready for review when you have a moment.', time: 'Mon · 14:00' }
  ],
  7: [{ from: 'them', text: 'Q1 campaign metrics summary attached.', time: 'Sun · 19:30' }],
  8: [{ from: 'them', text: 'Translation files ready for the new locale.', time: 'Fri · 15:45' }]
};

// The native chat app stores committed threads and contacts separately.
export function chatRecords() {
  const people = new Map(conversations.map(({ id, name }) => [id, name]));
  let saved;
  try {
    const contacts = JSON.parse(localStorage.getItem('gentelella-native-chat-contacts'));
    if (Array.isArray(contacts)) {
      for (const contact of contacts) {
        if (Number.isSafeInteger(contact?.id) && typeof contact.name === 'string') {
          people.set(contact.id, contact.name);
        }
      }
    }
    saved = JSON.parse(localStorage.getItem('gentelella-native-chat-threads'));
  } catch {
    /* Start with example threads. */
  }
  return Array.from(people, ([id, name]) => {
    const messages = Array.isArray(saved?.[id]) ? saved[id] : threads[id] || [];
    return {
      id,
      name,
      messages: messages.filter(
        row => typeof row?.text === 'string' && typeof row.time === 'string'
      )
    };
  });
}
