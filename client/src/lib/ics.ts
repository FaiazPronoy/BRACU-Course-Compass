export interface IcsEvent { id: string; title: string; date: string; time: string }

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// RFC 5545: lines over 75 bytes continue on the next line after a space, never splitting a character
function fold(line: string) {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > 75) {
      out.push(current);
      current = ' ';
      bytes = 1;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n');
}

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function toIcs(events: IcsEvent[], now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BRACU Course Compass//Study desk//EN', 'CALSCALE:GREGORIAN'];
  for (const e of events) {
    const day = new Date(e.date);
    lines.push('BEGIN:VEVENT', `UID:${e.id}@course-compass`, `DTSTAMP:${utc(now)}`);
    if (e.time) {
      lines.push(`DTSTART;TZID=Asia/Dhaka:${ymd(day)}T${e.time.replace(':', '')}00`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${ymd(day)}`, `DTEND;VALUE=DATE:${ymd(new Date(day.getTime() + 86400000))}`);
    }
    lines.push(`SUMMARY:${escape(e.title)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadIcs(events: IcsEvent[], name = 'course-compass.ics') {
  const url = URL.createObjectURL(new Blob([toIcs(events)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
