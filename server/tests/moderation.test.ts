import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { findCycle, topoOrder } from '../src/utils/graph';
import { suggest } from '../src/utils/suggest';
import { wilsonLower } from '../src/utils/wilson';
import { api, createAdmin, createCourse, createStudent, review, withDb } from './helpers';

const posted = async () => {
  const admin = await createAdmin();
  const course = await createCourse(admin.token);
  const author = await createStudent();
  const r = await api('POST', `/courses/${course.code}/reviews`, { token: author.token, body: review() });
  return { admin, course, author, id: r.body._id as string };
};

describe('reporting content', () => {
  it('reaches the admin queue, once per person', async () => {
    const { admin, id } = await posted();
    const s = await createStudent();
    const body = { targetType: 'review', target: id, reason: 'abusive', detail: 'Names a person' };
    expect((await api('POST', '/reports', { token: s.token, body })).status).toBe(201);
    expect((await api('POST', '/reports', { token: s.token, body })).status).toBe(409);
    const queue = await api('GET', '/admin/reports', { token: admin.token });
    expect(queue.body.some((r: any) => String(r.target) === id && r.status === 'open')).toBe(true);
  });

  it('cannot be used on your own post', async () => {
    const { author, id } = await posted();
    expect((await api('POST', '/reports', { token: author.token, body: { targetType: 'review', target: id, reason: 'spam' } })).status).toBe(400);
  });

  it('refuses something that does not exist', async () => {
    const s = await createStudent();
    const body = { targetType: 'review', target: '507f1f77bcf86cd799439011', reason: 'spam' };
    expect((await api('POST', '/reports', { token: s.token, body })).status).toBe(404);
  });

  it('is admin only to read and resolve', async () => {
    const s = await createStudent();
    expect((await api('GET', '/admin/reports', { token: s.token })).status).toBe(403);
    expect((await api('POST', '/admin/reports/507f1f77bcf86cd799439011/resolve', { token: s.token, body: { action: 'dismiss' } })).status).toBe(403);
    expect((await api('GET', '/admin/audit', { token: s.token })).status).toBe(403);
  });

  it('removes the post, closes every report on it and leaves an audit entry', async () => {
    const { admin, course, id } = await posted();
    const a = await createStudent();
    const b = await createStudent();
    const report = await api('POST', '/reports', { token: a.token, body: { targetType: 'review', target: id, reason: 'abusive' } });
    await api('POST', '/reports', { token: b.token, body: { targetType: 'review', target: id, reason: 'spam' } });
    expect((await api('POST', `/admin/reports/${report.body._id}/resolve`, { token: admin.token, body: { action: 'remove' } })).status).toBe(200);
    const left = await api('GET', `/courses/${course.code}/reviews`);
    expect(left.body.some((r: any) => r._id === id)).toBe(false);
    const open = await withDb((db) => db.collection('reports').countDocuments({ status: 'open', target: new mongoose.Types.ObjectId(id) }));
    expect(open).toBe(0);
    const audit = await api('GET', '/admin/audit', { token: admin.token });
    expect(audit.body.some((e: any) => e.action === 'report_removed' && e.target === id)).toBe(true);
  });

  it('keeps the post when dismissed', async () => {
    const { admin, course, id } = await posted();
    const s = await createStudent();
    const report = await api('POST', '/reports', { token: s.token, body: { targetType: 'review', target: id, reason: 'other' } });
    await api('POST', `/admin/reports/${report.body._id}/resolve`, { token: admin.token, body: { action: 'dismiss' } });
    expect((await api('GET', `/courses/${course.code}/reviews`)).body.some((r: any) => r._id === id)).toBe(true);
  });

  it('records a role change in the audit log', async () => {
    const admin = await createAdmin();
    const s = await createStudent();
    await api('PATCH', `/admin/users/${s.id}/role`, { token: admin.token, body: { role: 'admin' } });
    const audit = await api('GET', '/admin/audit', { token: admin.token });
    expect(audit.body.some((e: any) => e.action === 'role_changed' && e.target === s.id)).toBe(true);
  });
});

describe('notes', () => {
  it('strip script from stored HTML and keep formatting', async () => {
    const s = await createStudent();
    const content = '<h2>Heap</h2><p onclick="x()">a <strong>b</strong><script>alert(1)</script></p><img src=x onerror=alert(1)><a href="javascript:alert(1)">bad</a><a href="https://example.com">ok</a><ol><li data-list="bullet">one</li></ol>';
    const note = await api('POST', '/notes', { token: s.token, body: { title: 'XSS', content } });
    const saved = note.body.content as string;
    expect(saved).not.toMatch(/script|onclick|onerror|javascript:|<img/i);
    expect(saved).toContain('<strong>b</strong>');
    expect(saved).toContain('href="https://example.com"');
    expect(saved).toContain('data-list="bullet"');
  });

  it('are cleaned on update too', async () => {
    const s = await createStudent();
    const note = await api('POST', '/notes', { token: s.token, body: { title: 'XSS', content: '<p>fine</p>' } });
    const up = await api('PUT', `/notes/${note.body._id}`, { token: s.token, body: { content: '<p>x</p><iframe src="https://evil.test"></iframe>' } });
    expect(up.body.content).not.toMatch(/iframe/);
  });
});

describe('lists', () => {
  it('sort the whole forum before cutting a page', async () => {
    const admin = await createAdmin();
    const course = await createCourse(admin.token);
    const a = await createStudent();
    const b = await createStudent();
    const first = await api('POST', '/threads', { token: a.token, body: { course: course.code, title: 'The older popular question', body: 'Some detail about this question.' } });
    await api('POST', `/threads/${first.body._id}/vote`, { token: b.token });
    await api('POST', '/threads', { token: a.token, body: { course: course.code, title: 'A newer quiet question', body: 'Some detail about this question.' } });
    const page = await api('GET', `/threads?course=${course.code}&sort=top&limit=1`);
    expect(page.body).toHaveLength(1);
    expect(page.body[0]._id).toBe(first.body._id);
    expect(page.body[0].votes).toBe(1);
  });

  it('page through reviews', async () => {
    const { course } = await posted();
    const s = await createStudent();
    await api('POST', `/courses/${course.code}/reviews`, { token: s.token, body: review() });
    expect((await api('GET', `/courses/${course.code}/reviews?limit=1&page=2`)).body).toHaveLength(1);
    expect((await api('GET', `/courses/${course.code}/reviews?limit=1&page=3`)).body).toHaveLength(0);
  });
});

describe('the answer count', () => {
  it('stays true after adding and removing', async () => {
    const admin = await createAdmin();
    const course = await createCourse(admin.token);
    const a = await createStudent();
    const t = await api('POST', '/threads', { token: a.token, body: { course: course.code, title: 'How hard is the final?', body: 'Asking before I register.' } });
    const one = await api('POST', `/threads/${t.body._id}/answers`, { token: a.token, body: { text: 'first' } });
    await api('POST', `/threads/${t.body._id}/answers`, { token: a.token, body: { text: 'second' } });
    await api('DELETE', `/answers/${one.body._id}`, { token: a.token });
    expect((await api('GET', `/threads/${t.body._id}`)).body.answerCount).toBe(1);
  });
});

describe('prerequisites', () => {
  it('refuse a loop between courses', async () => {
    const admin = await createAdmin();
    const a = await createCourse(admin.token);
    const b = await createCourse(admin.token, { prerequisites: [a.code] });
    const res = await api('PUT', `/courses/${a.code}`, { token: admin.token, body: { code: a.code, title: a.title, department: 'CSE', prerequisites: [b.code] } });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain(b.code);
  });

  it('findCycle finds a loop and its path', () => {
    expect(findCycle({ A: ['B'], B: ['C'], C: ['A'] })).toEqual(['A', 'B', 'C', 'A']);
    expect(findCycle({ A: ['B'], B: [], C: ['B'] })).toBeNull();
    expect(findCycle({ A: ['MISSING'] })).toBeNull();
  });

  it('topoOrder puts every prerequisite first', () => {
    const order = topoOrder({ C: ['A', 'B'], B: ['A'], A: [] })!;
    expect(order.indexOf('A')).toBeLessThan(order.indexOf('B'));
    expect(order.indexOf('B')).toBeLessThan(order.indexOf('C'));
    expect(topoOrder({ A: ['B'], B: ['A'] })).toBeNull();
  });
});

describe('course suggestions', () => {
  const c = (code: string, prerequisites: string[], reviews = 3, rating = 4, difficulty = 3) => ({ code, title: code, department: 'CSE', prerequisites, stats: { reviews, rating, difficulty, workload: 3 } });

  it('only offers courses you can take', () => {
    const out = suggest([c('CSE110', []), c('CSE111', ['CSE110']), c('CSE220', ['CSE111'])], { passed: ['CSE110'], planned: [], saved: [], department: 'CSE' });
    expect(out.map((s) => s.code)).toEqual(['CSE111']);
  });

  it('skips what is planned already', () => {
    const out = suggest([c('CSE111', [])], { passed: [], planned: ['CSE111'], saved: [], department: 'CSE' });
    expect(out).toEqual([]);
  });

  it('ranks a course that unlocks more first, and says why', () => {
    const out = suggest([c('AAA101', []), c('BBB101', []), c('CCC101', ['BBB101']), c('DDD101', ['BBB101'])], { passed: [], planned: [], saved: [], department: 'CSE' });
    expect(out[0].code).toBe('BBB101');
    expect(out[0].reasons).toContain('unlocks');
  });
});

describe('wilsonLower', () => {
  it('trusts many votes over one', () => {
    expect(wilsonLower(90, 100)).toBeGreaterThan(wilsonLower(1, 1));
  });
  it('is 0 with no votes and stays in range', () => {
    expect(wilsonLower(0, 0)).toBe(0);
    const v = wilsonLower(5, 5);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
  });
});
