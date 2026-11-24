# Decisions

**1. httpOnly cookie instead of a stored token.** A script injected into the page cannot read it. The cost is CSRF exposure, handled by SameSite=Lax and a required custom header.

**2. `tokenVersion` instead of a session table.** JWTs stay simple, and one number ends every session. Each request already loads the user for the role check, so it adds no query.

**3. Existing accounts are not forced to verify.** Their flag is missing and treated as acceptable, so nobody loses access.

**4. A live site without SMTP does not require verification.** It could never deliver the link. This is a real limit of the free deployment.

**5. Rule-based suggestions.** A score anyone can read and explain, and no external service. It is not called machine learning.

**6. No MongoDB transactions.** They need a replica set, which the local setup and tests do not have. Deletes are ordered to be safely repeatable.

**7. The grade engine is copied, with fingerprints.** A shared package is too much for two small repos. CI fails if the copy changes without the fingerprints being updated.

**8. The needle points by a fixed priority.** Late work beats standing, standing beats planning. The order is unit tested and documented in `ARCHITECTURE.md`.
