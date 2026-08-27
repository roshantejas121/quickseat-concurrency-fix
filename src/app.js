const express = require('express');
const dotenv = require('dotenv');
const bookingRoutes = require('./routes/bookings');

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/bookings', bookingRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`QuickSeat API listening on port ${port}`);
  });
}

module.exports = app;
