# Viva guide: BRACU Course Compass

## 60 second explanation

Course Compass helps BRACU students decide what to take and stay on top of a semester. It has course reviews, a Q&A board, a semester planner with prerequisite checks, a CGPA tool and a study desk. The dashboard is a real compass: its needle points at whatever needs attention most, such as overdue work or a plan missing a prerequisite. It is a React client and an Express API on MongoDB.

## 5 minute demo

1. As a visitor, search `CSE221` and open the course.
2. Sign in with the Student button. Show the needle and the four bearings.
3. Open **Planner** and point at a course that needs a prerequisite.
4. Back on the course page, press **Report** on someone's review.
5. Sign in as Admin, open **Admin**, then **Reports**. Remove or keep the post, then open **Audit log**.
6. Switch to Bangla and to the dark theme from the footer.

## Critical flow: an authenticated request

1. `requireAppHeader` in `middlewares/auth.ts` refuses state changes without the app header.
2. `auth()` reads the `authToken` cookie and verifies the JWT.
3. It loads the user and compares `tokenVersion`, so revoked sessions fail.
4. The role comes from the database.
5. The controller validates with zod and checks ownership.
6. `globalErrorHandler` turns any failure into a clean response.

## Knowledge map

| Concept | Where | Show it by |
|---|---|---|
| Graphs, DFS, cycle detection | `server/src/utils/graph.ts` | Try to create a prerequisite loop |
| Sorting and scoring | `server/src/utils/suggest.ts` | "Worth taking next" |
| Decision logic | `client/src/lib/bearing.ts` | Needle and its tests |
| Dynamic programming | `client/src/lib/engine/boost.ts` | Shared knapsack function |
| Hashing | bcrypt, SHA-256 in `authToken.model.ts` | Stored hash differs from link |
| Web security | Cookies, CSRF, XSS, CSP | `SECURITY.md` |
| Databases | Indexes, TTL, atomic updates | `DATABASE.md` |
| Software engineering | SRS, UML, tests, CI | `docs/engineering` |
| HCI | Progressive disclosure, accessibility | Dashboard, browser checks |

## Questions and answers

**Basics**

1. **Why MongoDB?** Reviews, plans and notes have flexible shapes, and most reads fetch one document with its parts.
2. **Why Express?** Small and well understood, with middleware that suits auth and validation.
3. **What is middleware?** A function that runs before the handler and can stop or modify the request.
4. **What does zod do?** Validates and shapes input at the boundary.
5. **What is a JWT?** A signed token holding claims. The signature proves the server issued it.
6. **Where is the JWT stored?** In an httpOnly cookie that scripts cannot read.
7. **What is bcrypt's cost?** A work factor, 12 here, that makes guessing slow.
8. **What is Redux used for?** Remembering who is signed in on the client. It holds no secret.
9. **What is CORS?** A browser rule on which origins may read responses.
10. **How is Bangla handled?** Keys in `i18n/en.ts` and `bn.ts`.

**Design**

11. **Why modules by feature?** Related model and logic stay together.
12. **Why embed semesters in a plan?** They are always read together and belong to one owner.
13. **Why reference reviews?** They grow without limit.
14. **What is `answerCount`?** A stored count for sorting, recalculated from rows.
15. **Why does the page keep an array response with paging?** The total goes in `X-Total-Count`, so existing clients keep working.
16. **How is one review per course enforced?** A unique compound index, so even a race cannot create two.
17. **What pattern is `auth('admin')`?** A higher-order function returning middleware.
18. **Why a central error handler?** Consistent responses and no leaked stack traces.
19. **How does the compass choose?** A fixed priority in `bearingOf`.
20. **Is the suggestion AI?** No. It is a transparent rule-based score.

**Algorithms**

21. **How do you detect a prerequisite loop?** DFS with open and done states. Reaching an open node is a loop.
22. **Complexity?** O(V + E).
23. **Why check on save?** A loop would make those courses impossible to take.
24. **How does ranking work?** Courses that unlock more score higher, plus saved, same department and well rated.
25. **Why sort in the database?** Sorting after a limit ranks only that slice.

**Security**

26. **XSS?** React escapes text, notes are sanitised on the server, and CSP blocks inline scripts.
27. **CSRF?** SameSite=Lax plus a custom header another site cannot send.
28. **How do you log someone out everywhere?** Raise `tokenVersion`.
29. **Why hash reset tokens?** A leaked database then cannot reset accounts.
30. **How is a token single use?** One atomic `findOneAndUpdate` on an unused token.
31. **User enumeration?** Same message, and a dummy bcrypt compare keeps timing similar.
32. **NoSQL injection?** Inputs are validated and converted to strings.
33. **Why is the reset link built from `PUBLIC_URL`?** The Host header is attacker controlled.
34. **What does the audit log record?** Who did what to what, and when.

**Hard questions**

35. **What breaks at 100x users?** The dashboard loads the catalogue on each request, so it would need caching. Rate limits would need a shared store.
36. **Why no transactions?** They need a replica set. Deletes are ordered so a retry is safe.
37. **Can a fake student still post?** On a deployment with no SMTP, yes. That limit is documented.
38. **What if the client and server CGPA differ?** `engine-parity.test.ts` would fail.
39. **Why not refresh tokens?** A 7 day cookie with revocation was enough for this risk.
40. **What would you build next?** Degree progress from verified requirements, and a drawn prerequisite graph.

## Honest limits

- Demo data is made up, though course codes come from the catalogue file.
- There is no two-factor sign in, and no penetration test was done.
- Reviews are opinions, and faculty are shown by initials only.

## Contribution

From the README. Faiaz Abrar Zaman Pronoy led the project and built the server, CGPA, planner, Q&A, admin and tests. Sinthia Khandoker built reviews, the study desk and the Bangla translation.
