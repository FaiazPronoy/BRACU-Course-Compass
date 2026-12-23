# Security

**Assets.** Accounts, private notes and grades, and the integrity of public reviews.

| STRIDE | Threat | Control |
|---|---|---|
| Spoofing | Password guessing | bcrypt cost 12, lockout counted before the check (sign in, password and email change), network rate limit |
| Spoofing | Fake student reviews | Email confirmation when mail is configured |
| Tampering | Editing someone else's post | Ownership checks on the server |
| Repudiation | An admin denies a decision | Append-only audit log |
| Information disclosure | Stolen token by XSS | httpOnly cookie, CSP, sanitised notes |
| Information disclosure | Finding who has an account | Same reply and same hashing work |
| Denial of service | Login flood | Rate limit, body size limit |
| Elevation of privilege | Self-promotion to admin | Role read from the database, never from input |

**OWASP Top 10:2025.** A01 access control: `auth()`, ownership checks. A02 misconfiguration: helmet, CSP. A03 supply chain: lockfiles, `npm audit`. A04 cryptographic failures: bcrypt, hashed link tokens. A05 injection: zod, escaped regex, sanitised HTML. A07 authentication failures: lockout, revocation. A09 logging: audit log. A10 exceptional conditions: central error handler.

**Not covered.** No two-factor sign in. Rate limits are per process, so several server instances would each count separately. Email confirmation is off on a production deployment with no SMTP. No penetration test has been done.
