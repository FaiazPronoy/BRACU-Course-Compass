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
- A note made without a title was saved as "Untitled note" in the language the page was in, so English readers saw Bangla. The title is now stored empty and each reader sees the label in their own language.
- Tests reported "No test files found". The real cause was a test server left running from an earlier run: teardown started `taskkill` without waiting for it, and a failed setup never cleaned up, so the next run found the port taken. Vitest hid that message behind a crash in its own stack-trace code. Teardown now waits for the kill, and a failed setup stops the server before it gives up.

## Not built

Degree progress (needs verified requirement data), a drawn prerequisite graph, full-text search, notification preferences, routine `.ics` (deadline `.ics` export exists), flashcards.

## Added in the second pass

- Course compare at `/compare?a=CSE220&b=CSE221`: credits, rating, difficulty, workload, review count, prerequisites, what each course opens and the most reviewed faculty, side by side, in English and Bangla. It reads the same `/courses/:code` endpoint as the course page, so no new server code.
- Review comments by other students now carry a report button (type `comment`), which feeds the existing moderation queue.
