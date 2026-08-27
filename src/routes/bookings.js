const express = require('express');
const bookingService = require('../services/bookingService');
const prisma = require('../db');
const { bookingLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

function parsePositiveInteger(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

// The database's composite unique constraint is the source of truth for
// concurrent bookings. The limiter protects the endpoint from request floods.
router.post('/book', bookingLimiter, async (req, res, next) => {
  try {
    const userId = parsePositiveInteger(req.body.userId);
    const seatId = parsePositiveInteger(req.body.seatId);
    const showId = parsePositiveInteger(req.body.showId);

    if (!userId || !seatId || !showId) {
      return res.status(400).json({
        message: 'userId, seatId, and showId must be positive integers'
      });
    }

    const result = await bookingService.createBooking({ userId, seatId, showId });

    if (!result.success) {
      return res.status(result.status).json({ message: result.message });
    }

    return res.status(201).json(result.booking);
  } catch (error) {
    return next(error);
  }
});

router.get('/show/:showId', async (req, res, next) => {
  try {
    const showId = parsePositiveInteger(req.params.showId);

    if (!showId) {
      return res.status(400).json({ message: 'showId must be a positive integer' });
    }

    const bookings = await prisma.booking.findMany({
      where: { showId },
      include: {
        user: { select: { id: true, name: true } },
        seat: { select: { id: true, number: true } }
      },
      orderBy: { createdAt: 'asc' }
    });

    return res.status(200).json({
      total: bookings.length,
      bookings
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
