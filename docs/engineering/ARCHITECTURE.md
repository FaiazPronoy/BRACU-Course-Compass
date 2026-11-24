# Architecture

```mermaid
flowchart LR
  B[Browser: React, Redux, Ant Design] -->|JSON, httpOnly cookie| A[Express API]
  A --> M[Middleware: helmet, rate limit, app header, auth, zod]
  M --> C[Feature modules]
  C --> DB[(MongoDB)]
  C --> Mail[SMTP or dev outbox]
```

**Structure.** `server/src/modules/<feature>` holds each feature's model and controller. `utils` holds pure logic such as `graph`, `suggest` and `grades`. The built client is served by the same Express app, so production has one origin.

## Sign in

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as MongoDB
  B->>A: POST /auth/login
  A->>D: check lock, load user
  A->>A: bcrypt compare (dummy hash if no user)
  A-->>B: Set-Cookie authToken, HttpOnly, SameSite=Lax
  B->>A: GET /me/dashboard with cookie
  A->>A: verify JWT, compare tokenVersion
  A-->>B: dashboard data
```

## Report lifecycle

```mermaid
stateDiagram-v2
  [*] --> open
  open --> removed: admin removes post
  open --> dismissed: admin keeps post
```

## Compass priority

```mermaid
flowchart TD
  A{Overdue work?} -->|yes| N[North: Due]
  A -->|no| B{CGPA under 2.00?}
  B -->|yes| W[West: Progress]
  B -->|no| C{Planned course missing a prerequisite?}
  C -->|yes| S[South: Plan]
  C -->|no| D{Due within 3 days?}
  D -->|yes| N
  D -->|no| E{No courses chosen?}
  E -->|yes| F[East: Courses]
  E -->|no| G{Nothing planned?}
  G -->|yes| S
  G -->|no| N
```
