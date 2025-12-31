const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./database');
const { error } = require('console');

const app = express();
const PORT = 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('static'));

// Test route
app.get('/api/test', (req, res) => {
    res.json({ message: 'Server is working!' });
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Get all goals
app.get('/api/goals', (req, res) => {
  db.all('SELECT * FROM goals', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows);
    }
  });
});

// Create a new entry
app.post('/api/entries', (req, res) => {
  const { goal_id, date, completed, duration_mins, notes } = req.body;

  const sql = `
    INSERT INTO entries (goal_id, date, completed, duration_mins, notes)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.run(sql, [goal_id, date, completed ? 1 : 0, duration_mins, notes], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json({
        id: this.lastID,
        message: 'Entry logged successfully!'
      });
    }
  });
});

app.get('/api/entries', (req, res) => {
  const sql = `
    SELECT entries.*,
      goals.name as goal_name,
      goals.target_frequency
    FROM entries
    JOIN goals ON entries.goal_id = goals.id
    ORDER BY entries.date DESC, entries.created_at DESC
  `;

  db.all(sql, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows);
    }
  });
});

// Get entries for current week
app.get('/api/entries/week', (req, res) => {
  // Get start of current week (Sunday)
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const startDate = startOfWeek.toISOString().split('T')[0];

  const sql = `
    SELECT
      entries.*,
      goals.name as goal_name,
      goals.target_frequency
    FROM entries
    JOIN goals ON entries.goal_id = goals.id
    WHERE entries.date >= ?
    ORDER BY entries.date DESC
  `;

  db.all(sql, [startDate], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows);
    }
  });
});

// Get weekly summary by goal
app.get('/api/summary/week', (req, res) => {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const startDate = startOfWeek.toISOString().split('T')[0];

  const sql = `
    SELECT
      goals.id,
      goals.name,
      goals.target_frequency,
      COUNT(entries.id) as count,
      SUM(entries.duration_mins) as total_duration
    FROM goals
    LEFT JOIN entries ON goals.id = entries.goal_id
      AND entries.date >= ?
      AND entries.completed = 1
    GROUP BY goals.id
    ORDER BY goals.id
  `;

  db.all(sql, [startDate], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows);
    }
  });
});

// Start server
app.listen(PORT, () => {
    console.log(`Goal tracker running at http://localhost:${PORT}`);
});