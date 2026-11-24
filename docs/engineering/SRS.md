# Software requirements

Structure informed by ISO/IEC/IEEE 29148.

**Purpose.** Help BRAC University students choose courses, plan semesters and keep track of study.

**Actors.** Visitor, student, admin.

| ID | The system shall |
|---|---|
| FR1 | Let a visitor search and filter the catalogue |
| FR2 | Register BRACU email holders and confirm the email |
| FR3 | Sign in, sign out, sign out everywhere, and reset a password |
| FR4 | Accept one review per student per course |
| FR5 | Support questions, answers, votes and an accepted answer |
| FR6 | Plan semesters and flag unmet prerequisites |
| FR7 | Refuse a prerequisite loop |
| FR8 | Calculate CGPA with BRACU rules |
| FR9 | Provide tasks, calendar, notes and a focus timer |
| FR10 | Export calendar events as `.ics` |
| FR11 | Show a dashboard whose compass points to what needs attention |
| FR12 | Suggest courses the student can take, with the reason |
| FR13 | Let students report posts, and admins remove or keep them |
| FR14 | Record admin decisions in an audit log |
| FR15 | Work in English and Bangla |

| ID | Non-functional requirement | Check |
|---|---|---|
| NFR1 | Session tokens are unreadable by scripts | `security.test.ts`, browser check of storage |
| NFR2 | Link tokens are stored only as hashes | `security.test.ts` |
| NFR3 | WCAG AA contrast in both themes and languages | `tools/browser_checks.py` |
| NFR4 | No sideways scroll at 390 px | `tools/browser_checks.py` |
| NFR5 | Client and server agree on every CGPA case | `engine-parity.test.ts` |
