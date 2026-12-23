import { describe, expect, it } from 'vitest';
import { api, baseUrl, createStudent, createCourse, createAdmin, getUserDoc, review, withDb } from './helpers';

const latestMail = async (to: string) => {
  const mail = await withDb((db) => db.collection('devmails').find({ to }).sort({ _id: -1 }).limit(1).next());
  return /token=([a-f0-9]{64})/.exec(mail?.text ?? '')?.[1] ?? '';
};

const register = async () => {
  const email = `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}@g.bracu.ac.bd`;
  const res = await api('POST', '/auth/register', { body: { name: 'New Student', email, password: 'Student@123' } });
  return { email, token: res.token, res };
};

describe('the session cookie', () => {
  it('never puts the token in the response body', async () => {
    const { res } = await register();
    expect(res.status).toBe(201);
    expect(res.body.token).toBeUndefined();
    expect(res.token).toBeTruthy();
  });

  it('is httpOnly and SameSite', async () => {
    const r = await fetch(`${baseUrl()}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'CourseCompass' },
      body: JSON.stringify({ email: (await createStudent()).email, password: 'Student@123' }),
    });
    const cookie = r.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('no longer accepts a bearer token', async () => {
    const s = await createStudent();
    const r = await fetch(`${baseUrl()}/auth/me`, { headers: { Authorization: `Bearer ${s.token}` } });
    expect(r.status).toBe(401);
  });

  it('refuses a state change without the app header', async () => {
    const s = await createStudent();
    const r = await fetch(`${baseUrl()}/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `authToken=${s.token}` },
      body: JSON.stringify({ name: 'Forged' }),
    });
    expect(r.status).toBe(403);
    expect((await getUserDoc(s.email)).name).not.toBe('Forged');
  });
});

describe('revoking sessions', () => {
  it('ends old sessions when the password changes, and keeps this one', async () => {
    const s = await createStudent();
    const other = (await api('POST', '/auth/login', { body: { email: s.email, password: s.password } })).token;
    const changed = await api('POST', '/me/password', { token: s.token, body: { oldPassword: s.password, newPassword: 'Another@123' } });
    expect(changed.status).toBe(200);
    expect((await api('GET', '/auth/me', { token: other })).status).toBe(401);
    expect((await api('GET', '/auth/me', { token: changed.token })).status).toBe(200);
  });

  it('signs out everywhere', async () => {
    const s = await createStudent();
    expect((await api('POST', '/auth/logout-all', { token: s.token })).status).toBe(200);
    expect((await api('GET', '/auth/me', { token: s.token })).status).toBe(401);
  });
});

describe('email verification', () => {
  it('blocks posting until verified, then allows it', async () => {
    const admin = await createAdmin();
    const course = await createCourse(admin.token);
    const { email, token } = await register();
    const before = await api('POST', `/courses/${course.code}/reviews`, { token, body: review() });
    expect(before.status).toBe(403);

    const code = await latestMail(email);
    expect(code).toHaveLength(64);
    expect((await api('POST', '/auth/verify', { body: { token: code } })).status).toBe(200);
    expect((await api('POST', `/courses/${course.code}/reviews`, { token, body: review() })).status).toBe(201);
  });

  it('stores only a hash of the link token', async () => {
    const { email } = await register();
    const code = await latestMail(email);
    const stored = await withDb((db) => db.collection('authtokens').findOne({ hash: code }));
    expect(stored).toBeNull();
  });

  it('refuses a made up token', async () => {
    expect((await api('POST', '/auth/verify', { body: { token: 'a'.repeat(64) } })).status).toBe(400);
  });

  it('leaves accounts from before verification working', async () => {
    const admin = await createAdmin();
    const course = await createCourse(admin.token);
    const { email, token } = await register();
    await withDb((db) => db.collection('users').updateOne({ email }, { $unset: { emailVerified: 1 } }));
    expect((await api('POST', `/courses/${course.code}/reviews`, { token, body: review() })).status).toBe(201);
  });
});

describe('password reset', () => {
  it('answers the same for known and unknown emails', async () => {
    const s = await createStudent();
    const known = await api('POST', '/auth/forgot', { body: { email: s.email } });
    const unknown = await api('POST', '/auth/forgot', { body: { email: 'nobody@g.bracu.ac.bd' } });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);
  });

  it('works once, and ends old sessions', async () => {
    const s = await createStudent();
    await api('POST', '/auth/forgot', { body: { email: s.email } });
    const code = await latestMail(s.email);
    expect((await api('POST', '/auth/reset', { body: { token: code, password: 'Brand@New123' } })).status).toBe(200);
    expect((await api('POST', '/auth/reset', { body: { token: code, password: 'Again@New123' } })).status).toBe(400);
    expect((await api('GET', '/auth/me', { token: s.token })).status).toBe(401);
    expect((await api('POST', '/auth/login', { body: { email: s.email, password: 'Brand@New123' } })).status).toBe(200);
  });

  it('refuses an expired link', async () => {
    const s = await createStudent();
    await api('POST', '/auth/forgot', { body: { email: s.email } });
    const code = await latestMail(s.email);
    await withDb((db) => db.collection('authtokens').updateMany({ purpose: 'reset' }, { $set: { expiresAt: new Date(Date.now() - 1000) } }));
    expect((await api('POST', '/auth/reset', { body: { token: code, password: 'Brand@New123' } })).status).toBe(400);
  });

  it('refuses a short new password', async () => {
    const s = await createStudent();
    await api('POST', '/auth/forgot', { body: { email: s.email } });
    expect((await api('POST', '/auth/reset', { body: { token: await latestMail(s.email), password: 'short' } })).status).toBe(400);
  });
});

describe('the server', () => {
  it('survives a restart of the lockout: attempts live in the database', async () => {
    const s = await createStudent();
    await api('POST', '/auth/login', { body: { email: s.email, password: 'wrong-password' } });
    const row = await withDb((db) => db.collection('loginattempts').findOne({ email: s.email }));
    expect(row?.count).toBe(1);
  });

  it('has a health check', async () => {
    const res = await api('GET', '/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('sends security headers', async () => {
    const r = await fetch(`${baseUrl()}/health`);
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('content-security-policy')).toContain("script-src 'self'");
  });
});

describe('guessing a password', () => {
  it('gets five tries even when they are sent together', async () => {
    const s = await createStudent();
    const tries = await Promise.all(Array.from({ length: 20 }, () =>
      api('POST', '/auth/login', { body: { email: s.email, password: 'wrong-password' } })));
    expect(tries.filter((r) => r.status === 401)).toHaveLength(5);
    expect(tries.filter((r) => r.status === 429)).toHaveLength(15);
  });

  it.each(['/me/password', '/me/email'])('is limited on %s too', async (path) => {
    const s = await createStudent();
    const guess = (given: string) => api('POST', path, {
      token: s.token, body: { oldPassword: given, password: given, newPassword: 'Another@123', email: s.email },
    });
    for (let i = 0; i < 5; i++) expect((await guess('wrong-password')).status).toBe(400);
    expect((await guess(s.password)).status).toBe(429);
  });
});

it.each(['/auth/resend-verification', '/me/email'])('%s, which sends mail, has a rate limit', async (path) => {
  const r = await fetch(baseUrl() + path, { method: 'POST', headers: { 'X-Requested-With': 'CourseCompass' } });
  expect(r.headers.get('ratelimit')).toBeTruthy();
});
