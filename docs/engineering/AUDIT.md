# Audit

Checked against the code on 24 November 2026, on branch `complete-v3`.

| ID | Finding | Result | Fix | Test |
|---|---|---|---|---|
| K1 | JWT kept in localStorage and returned in the body | Confirmed | httpOnly cookie only, app header for CSRF, old stored tokens removed by a persist migration | `security.test.ts` |
| K2 | Tokens could not be revoked | Confirmed | `tokenVersion` in the JWT and on the user | `security.test.ts` |
| K3 | No proof of email ownership, no password reset | Confirmed | Hashed, expiring, single-use tokens in `authToken.model.ts` | `security.test.ts` |
| K4 | In-memory lockout, timing leak on unknown email | Confirmed | `loginAttempt.model.ts` with TTL, dummy bcrypt compare | `security.test.ts`, `accounts.test.ts` |
| K5 | No helmet, CSP or rate limit | Confirmed | `app.ts` | `security.test.ts` |
| K6 | No paging; "top" sorted only the newest 100 | Confirmed | `paginate.ts`, database sort | `moderation.test.ts` |
| K7 | Multi-document writes not atomic | Confirmed | Children deleted first so retry is safe, answer count derived from rows. Transactions not used because local and test MongoDB run standalone | `moderation.test.ts` |
| K8 | No report queue or audit log | Confirmed | `modules/moderation` | `moderation.test.ts` |
| K9 | Note HTML stored raw | Confirmed | Allowlist sanitising on the server | `moderation.test.ts` |
| K10 | Anek Bangla loaded | Confirmed | Mina | Read in `index.html` |
| K11 | No health check or SIGTERM handling | Confirmed | `/api/v1/health`, graceful stop | `security.test.ts` for health. Shutdown not tested |
| K12 | Greeting and tile dashboard | Confirmed | Compass dashboard | Browser checks |

## Found while working

- Dashboard stayed on a loading state forever if its request failed. It now shows an error and a retry.
- `sanitize-html` 2.18 pulls in an ES-only parser that crashes CommonJS on Node 20, so `htmlparser2` is pinned to 10 through `overrides`.
- Test port 3100 clashed with Docker on this machine, so `TEST_PORT` was added.

## Not built

Degree progress (needs verified requirement data), a drawn prerequisite graph, course compare, full-text search, notification preferences, routine `.ics`, flashcards. Comment reports exist in the API, but comments have no report button yet.
