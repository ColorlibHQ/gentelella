import { shiftDay } from './calendar-store.js';

// Move both endpoints together, preserving the task duration across DST changes.
export function reschedule(task, dueDate) {
  const days = (Date.parse(dueDate) - Date.parse(task.dueDate)) / 86400000;
  return { ...task, dueDate, startDate: shiftDay(task.startDate, days) };
}

const escapeText = text => text.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[,;]/g, '\\$&');
const stamp = date => date.replace(/[-:]/g, '') + (date.includes('T') ? '00' : '');
const encoder = new TextEncoder();

// iCalendar lines are limited to 75 octets, including continuation whitespace.
function fold(line) {
  let total = 0;
  let output = '';
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (total + bytes > 75) {
      output += '\r\n ';
      total = 1;
    }
    output += char;
    total += bytes;
  }
  return output;
}

export function calendarFile(namespace, events, tasks) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + namespace + '//Calendar//EN'];
  const now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  // Timed events are floating local times, matching the calendar editor.
  function add({ id, title, start, end, allDay }) {
    const type = allDay ? ';VALUE=DATE:' : ':';
    lines.push('BEGIN:VEVENT', 'UID:' + id + '@' + namespace + '.local', 'DTSTAMP:' + now,
      'DTSTART' + type + stamp(start), 'DTEND' + type + stamp(end),
      'SUMMARY:' + escapeText(title), 'END:VEVENT');
  }
  events.forEach(add);
  tasks.forEach(task => add({ ...task, allDay:true, start:task.dueDate, end:shiftDay(task.dueDate, 1) }));
  lines.push('END:VCALENDAR', '');
  return lines.map(fold).join('\r\n');
}
