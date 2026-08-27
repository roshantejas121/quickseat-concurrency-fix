const { Prisma } = require('@prisma/client');
const prisma = require('../db');

async function createBooking({ userId, seatId, showId }) {
  try {
    const booking = await prisma.booking.create({
      data: { userId, seatId, showId }
    });

    return { success: true, booking };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return {
        success: false,
        status: 409,
        message: 'Seat already booked for this show'
      };
    }

    throw error;
  }
}

module.exports = { createBooking };
