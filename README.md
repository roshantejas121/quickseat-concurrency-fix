# QuickSeat — Concurrency-Safe Booking API

QuickSeat is a flash-sale seat booking API designed for simultaneous booking attempts. The implementation uses two complementary defenses: an IP-based limiter protects server capacity, while a PostgreSQL composite unique constraint makes duplicate seat ownership impossible.

## Setup

Install dependencies and configure a PostgreSQL database:

```bash
npm install
cp .env.example .env
# Set DATABASE_URL in .env
```

Apply the checked-in Prisma migration and seed sample data:

```bash
npx prisma migrate deploy
node prisma/seed.js
```

Start the API with `npm run dev` for development or `npm start` for a normal process. Run `npm run validate` to validate the Prisma schema and JavaScript syntax.

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/bookings/book` | Book a seat for a show |
| `GET` | `/api/bookings/show/:showId` | List all bookings for a show |
| `GET` | `/health` | Health check |

A booking request has the following shape:

```json
{
  "userId": 1,
  "seatId": 1,
  "showId": 1
}
```

The booking endpoint accepts at most ten attempts per IP in one minute. The eleventh attempt returns `429 Too Many Requests`. A valid booking returns `201 Created`. If the same `(seatId, showId)` pair already exists, Prisma reports `P2002`; the service translates that expected conflict into `409 Conflict`.

## Why This Is Concurrency-Safe

The route intentionally does not call `findFirst()` before inserting. A pre-check would create a race window because two requests could both observe an empty result before either insert commits. Instead, `@@unique([seatId, showId])` in `prisma/schema.prisma` lets PostgreSQL arbitrate competing writes atomically. The first insert wins and the losing request receives a clear conflict response.

The rate limiter is defense layer one: it reduces floods and protects server resources. The database constraint is defense layer two: it protects the invariant even when concurrent requests originate from different IP addresses or bypass the HTTP route.

## Verification

Use two concurrent requests with different users but the same seat and show. The expected outcome is one `201` and one `409`, with exactly one booking in the database:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:3000/api/bookings/book \
  -H 'Content-Type: application/json' \
  -d '{"userId":1,"seatId":1,"showId":1}' &
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:3000/api/bookings/book \
  -H 'Content-Type: application/json' \
  -d '{"userId":2,"seatId":1,"showId":1}' &
wait
curl http://localhost:3000/api/bookings/show/1
```

See [`concurrency-explainer.md`](./concurrency-explainer.md) for the technical rationale behind the design.
