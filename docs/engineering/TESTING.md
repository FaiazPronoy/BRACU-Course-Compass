# Testing

```bash
cd server && npm test
cd client && npm test && npm run typecheck && npm run lint
node tools/check_engine.mjs
python -X utf8 tools/browser_checks.py
```

| Level | Where | Covers |
|---|---|---|
| Unit | `client/src/**/*.test.ts` | Grade engine, compass bearing, `.ics` |
| API integration | `server/tests` | Real server with in-memory MongoDB |
| Security regression | `security.test.ts`, `moderation.test.ts` | Sessions, CSRF, tokens, XSS, access control |
| Parity | `engine-parity.test.ts` | Client and server give the same CGPA |
| Browser | `tools/browser_checks.py` | Every role, both themes and languages, contrast, phone width |

**Decision table for the compass:** each priority branch has a test in `bearing.test.ts`, including the boundary CGPA of exactly 2.00.

**Not measured:** line coverage. Graceful shutdown is not tested automatically.
