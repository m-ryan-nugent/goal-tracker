const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');

// Import routes
const goalRoutes = require('./src/routes/goals');
const entryRoutes = require('./src/routes/entries');
const photoRoutes = require('./src/routes/photos');
const streakRoutes = require('./src/routes/streaks');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('public/uploads'));

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API routes
app.use('/api/goals', goalRoutes);
app.use('/api/entries', entryRoutes);
app.use('/api/photos', photoRoutes);
app.use('/api/streaks', streakRoutes);

// Test route
app.get('/api/test', (req, res) => {
    res.json({ message: 'Server is working!' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Goal tracker running on port ${PORT}`);
  console.log(`Local: http://localhost:${PORT}`);
});