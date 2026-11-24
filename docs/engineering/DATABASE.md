# Data model

MongoDB, through Mongoose. Normal forms are a relational idea, so this page explains the equivalent reasoning.

```mermaid
erDiagram
  USER ||--o{ REVIEW : writes
  COURSE ||--o{ REVIEW : has
  REVIEW ||--o{ REVIEW_COMMENT : has
  COURSE ||--o{ THREAD : has
  THREAD ||--o{ ANSWER : has
  USER ||--o| PLAN : owns
  USER ||--o{ TODO : owns
  USER ||--o{ NOTE : owns
  USER ||--o{ EVENT : owns
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ REPORT : files
  USER ||--o{ AUTH_TOKEN : has
  USER ||--o{ AUDIT_LOG : acts
```

**Embedded:** plan semesters and grade records, because they are always read with their plan and belong to one student.

**Referenced:** reviews, threads and answers, because they grow without limit and are queried on their own.

**Deliberate duplication:** `Thread.answerCount` is stored for sorting, and is recalculated from the answers after each change so it cannot drift.

**Constraints in the database:** unique email, one review per student per course, one open report per person per post, one attempt row per email.

**TTL indexes:** auth tokens, login attempts, development mail.

**Consistency.** A single document update is atomic in MongoDB. Single-use tokens use one `findOneAndUpdate`, so two requests cannot both spend a token. Multi-document deletes remove children first, so a retry finishes the job.
