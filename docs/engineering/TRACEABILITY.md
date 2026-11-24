# Traceability

| Requirement | Code | Test |
|---|---|---|
| FR1 | `course.controller.ts` `listCourses` | `courses.test.ts` |
| FR2 | `auth.controller.ts` `register`, `verifyEmail` | `accounts.test.ts`, `security.test.ts` |
| FR3 | `auth.controller.ts`, `middlewares/auth.ts` | `security.test.ts` |
| FR4 | `review.controller.ts`, unique index in `review.model.ts` | `reviews.test.ts` |
| FR5 | `forum.controller.ts` | `forum.test.ts` |
| FR6 | `planner.controller.ts` | `planner.test.ts` |
| FR7 | `utils/graph.ts` `findCycle`, `noLoop` | `moderation.test.ts` |
| FR8 | `client/src/lib/engine`, `server/src/utils/grades.ts` | Engine tests, `engine-parity.test.ts` |
| FR9 | `study.controller.ts`, `pages/Study.tsx` | `study.test.ts` |
| FR10 | `client/src/lib/ics.ts` | `ics.test.ts` |
| FR11 | `pages/Home.tsx`, `lib/bearing.ts` | `bearing.test.ts`, browser checks |
| FR12 | `utils/suggest.ts` | `moderation.test.ts` |
| FR13 | `modules/moderation` | `moderation.test.ts` |
| FR14 | `moderation.model.ts` `audit` | `moderation.test.ts` |
| FR15 | `client/src/i18n` | Bangla pass in `tools/browser_checks.py` |
