# Concurrency Explainer

**Completed by:** Manus AI  
**Date:** 2026-08-27

---

## The Root Cause — Why Check-Then-Insert Fails

The original endpoint used two independent database operations: it first called `findFirst()` to see whether the `(seatId, showId)` pair existed, and then called `create()` when no booking was found. Those operations were not one indivisible transaction. The time between the read and the write is a race window. A race condition occurs when the result depends on the order in which overlapping requests happen to reach the database.

For example, Alice and Bob can submit the same seat at nearly the same time. Alice's read can run before either booking has been written, so it reports no match. Bob's read can run during the same interval and receive the identical answer. Both requests then continue to `create()`. Because each request made its decision from an earlier snapshot, both inserts can succeed, even though only one seat is available. Making the application check faster does not remove the window; it only makes the window smaller.

---

## Why the Unique Constraint Fixes It

The `@@unique([seatId, showId])` rule moves ownership of this invariant to the database. The database maintains a unique index for that pair and evaluates every insert against it as part of the write. When two concurrent inserts compete for the same key, the database allows one to commit and rejects the other. There is no separate application-level observation that can become stale between the check and the write. This protects the data even if another process, script, or future endpoint writes to the same table, making the constraint the authoritative concurrency guard.

---

## Why Rate Limiting Alone Is Not Enough

The limiter and the unique constraint defend against different threats. `express-rate-limit` allows at most ten booking attempts from one IP during the configured one-minute window, which reduces floods and protects server capacity. However, two legitimate users can each make one request and remain well below that limit. If their requests target the same seat and the table has no unique constraint, both can still pass a check-then-insert flow and create duplicate bookings. Rate limiting controls volume; it does not serialize or atomically coordinate writes. Both layers are therefore required.

---

## What P2002 Means and Why 409

Prisma error `P2002` identifies a unique-constraint violation. In this API, it is the expected result for the request that loses a concurrent booking race, not an unexpected server failure. Returning `409 Conflict` tells the client that the request was syntactically valid but conflicts with the current state of the resource: another booking already owns that seat for the show. `400 Bad Request` would incorrectly suggest malformed input, while `500 Internal Server Error` would hide a predictable business outcome and make clients or monitoring treat normal contention as an outage. The service catches only this known error and rethrows everything else so genuine failures still reach the global error handler.

---

**Total word count:** 466
