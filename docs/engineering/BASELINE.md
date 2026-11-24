# Baseline and current results

Measured on Windows 11, Node 20.17, 24 November 2026. Set `TEST_PORT` if port 3100 is busy.

| Command | On `main` | On `complete-v3` |
|---|---|---|
| `cd server && npm test` | 170 passed | 211 passed |
| `cd client && npm test` | 70 passed | 82 passed |
| `cd client && npm run typecheck` | Clean | Clean |
| `cd client && npm run lint` | 0 errors, 5 warnings | 0 errors on last complete run |
| `npm audit --omit=dev --audit-level=high` in `server` | Not recorded | 0 vulnerabilities |
| `python -X utf8 tools/browser_checks.py` | Not recorded | 25 passed |
