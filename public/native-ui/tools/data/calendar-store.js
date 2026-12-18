import { recordActivity } from './workflow-activity.js';
import { sameSource, validSource } from './message-source.js';

export const CALENDAR_KEY = 'gentelella-desk-calendar-v1:';
export const SAMPLE_DATE = '2026-04-25';
export const CATEGORIES = { work: 'Work', team: 'Team', personal: 'Personal', travel: 'Travel', finance: 'Finance', birthday: 'Birthdays' };

const examples = [
  ['Q2 kickoff', '2026-04-01T09:00', 'work'],
  ['Design review', '2026-04-02T11:00', 'team'],
  ['Lunch w/ Marcus', '2026-04-03T13:00', 'personal'],
  ['🎂 Sara birthday', '2026-04-05', 'birthday'],
  ['Standup', '2026-04-07T10:00', 'work'],
  ['Brand workshop', '2026-04-07T14:00', 'team'],
  ['All-hands', '2026-04-08T15:00', 'work'],
  ['✈ Lisbon trip', '2026-04-09', 'travel', '2026-04-13'],
  ['Investor sync', '2026-04-14T16:00', 'work'],
  ['📑 Tax deadline', '2026-04-15', 'finance'],
  ['Invoice approval', '2026-04-17T12:00', 'finance'],
  ['Run with Mira', '2026-04-20T07:00', 'personal'],
  ['Earth day talk', '2026-04-22T14:00', 'team'],
  ['✓ Dependency merge', '2026-04-23', 'work'],
  ['Coffee w/ Rita', '2026-04-24T10:00', 'personal'],
  ['PR reviews', '2026-04-24T15:00', 'work'],
  ['Run · 5K', '2026-04-25T07:00', 'personal'],
  ['Dinner @ Carla\'s', '2026-04-25T20:00', 'personal'],
  ['Sprint planning', '2026-04-27T10:00', 'work'],
  ['Board review', '2026-04-28T14:00', 'work'],
  ['Eng review', '2026-04-28T17:00', 'team'],
  ['Anya 1:1', '2026-04-29T11:30', 'team'],
  ['Newsletter goes out', '2026-04-30T09:00', 'team'],
  ['Yoga', '2026-04-30T19:00', 'personal'],
];

export function localDate(date, withTime = false) {
  const pad = value => String(value).padStart(2, '0');
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  return withTime ? `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}` : day;
}

export function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return localDate(new Date(`${value}T12:00`)) === value;
}

export function shiftDay(day, count) {
  const date = new Date(`${day}T12:00`);
  date.setDate(date.getDate() + count);
  return localDate(date);
}

function hourLater(start) {
  return localDate(new Date(new Date(start).getTime() + 3600000), true);
}

function validPoint(value, allDay) {
  if (allDay) return validDay(value);
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) &&
    localDate(new Date(value), true) === value;
}

function checkEvent(event) {
  if (!event || typeof event.id !== 'string' || !/^[a-z0-9-]{1,100}$/.test(event.id) || typeof event.title !== 'string' ||
      !event.title.trim() || typeof event.allDay !== 'boolean' || !Object.hasOwn(CATEGORIES, event.category)) {
    throw new Error('Enter a title and select a calendar.');
  }
  if (event.source !== undefined && !validSource(event.source)) throw new Error('Invalid message link.');
  if (!validPoint(event.start, event.allDay) || !validPoint(event.end, event.allDay)) {
    throw new Error('Enter valid dates and times.');
  }
  if (event.end <= event.start) throw new Error('The event must end after it starts.');
}

const seed = new Map(examples.map(([title, start, category, end], index) => {
  const id = `sample-${index + 1}`;
  const allDay = !start.includes('T');
  return [id, { id, title, category, start, allDay, end: end || (allDay ? shiftDay(start, 1) : hourLater(start)) }];
}));

seed.set('pricing-sync', {
  id: 'pricing-sync', title: 'Pricing sync', category: 'team', allDay: false,
  start: '2026-04-25T14:00', end: '2026-04-25T14:15',
});

function validStored(id, raw) {
  if (raw === null) return seed.get(id) || null;
  try {
    const event = JSON.parse(raw);
    if (event === null) return null;
    checkEvent(event);
    return event.id === id ? event : seed.get(id) || null;
  } catch {
    return seed.get(id) || null;
  }
}

export function readEvents() {
  const map = new Map(seed);
  try {
    const storage = window.localStorage;
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(CALENDAR_KEY)) continue;
      const id = key.slice(CALENDAR_KEY.length);
      const event = validStored(id, storage.getItem(key));
      if (event) map.set(id, event);
      else map.delete(id);
    }
  } catch { /* Sample events can still be viewed when storage is disabled. */ }
  return [...map.values()].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}

// One key per event keeps edits to unrelated events independent across tabs.
// Null is a tombstone for a deleted sample event.
export function writeEvent(original, replacement) {
  if (replacement) checkEvent(replacement);
  if (!original && replacement.source && readEvents().some(event => sameSource(event.source, replacement.source))) {
    throw new Error('An event already exists for this message. Close the editor to open it.');
  }
  const id = original?.id || replacement.id;
  const key = CALENDAR_KEY + id;
  let current;
  try { current = validStored(id, window.localStorage.getItem(key)); } catch {
    throw new Error('Unable to access calendar storage in this browser.');
  }
  if (JSON.stringify(original) !== JSON.stringify(current)) {
    throw new Error('This event changed in another tab. Close the editor and reopen it to use the latest version.');
  }
  try {
    if (!replacement && !seed.has(id)) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(replacement));
  } catch {
    throw new Error('Unable to save this change in browser storage.');
  }
  const action = !replacement ? 'Event deleted' : original ? 'Event updated' : 'Event scheduled';
  recordActivity(replacement ? 'event' : '', id, action, (replacement || original).title);
}

export function overlaps(event, startDay, endDay) {
  // event.end is exclusive. A timed event ending exactly at midnight belongs only to the previous day.
  const start = `${startDay}T00:00`;
  const end = `${endDay}T00:00`;
  const eventStart = event.allDay ? `${event.start}T00:00` : event.start;
  const eventEnd = event.allDay ? `${event.end}T00:00` : event.end;
  return eventStart < end && eventEnd > start;
}
