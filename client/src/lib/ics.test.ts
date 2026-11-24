import { describe, expect, it } from 'vitest';
import { toIcs } from './ics';

const stamp = new Date('2026-11-24T00:00:00Z');

describe('toIcs', () => {
  it('writes a calendar with CRLF line endings', () => {
    const out = toIcs([{ id: '1', title: 'Quiz', date: '2026-12-01T00:00:00.000Z', time: '14:30' }], stamp);
    expect(out.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(out.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(out).toContain('DTSTART;TZID=Asia/Dhaka:20261201T143000');
    expect(out).toContain('UID:1@course-compass');
  });

  it('writes an all day event with an exclusive end date', () => {
    const out = toIcs([{ id: '2', title: 'Fair', date: '2026-12-31T00:00:00.000Z', time: '' }], stamp);
    expect(out).toContain('DTSTART;VALUE=DATE:20261231');
    expect(out).toContain('DTEND;VALUE=DATE:20270101');
  });

  it('escapes the characters the format reserves', () => {
    const out = toIcs([{ id: '3', title: 'A, B; C\\D\nE', date: '2026-12-01T00:00:00.000Z', time: '' }], stamp);
    expect(out).toContain('SUMMARY:A\\, B\\; C\\\\D\\nE');
  });

  it('folds long lines at 75 bytes', () => {
    const out = toIcs([{ id: '4', title: 'ক'.repeat(60), date: '2026-12-01T00:00:00.000Z', time: '' }], stamp);
    for (const line of out.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(out.replace(/\r\n /g, '')).toContain(`SUMMARY:${'ক'.repeat(60)}`);
  });
});
