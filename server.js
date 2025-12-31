const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./database');
const multer = require('multer');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

const validateEntry = (body) => {
  const errors = [];
  if (!body.goal_id || !Number.isInteger(Number(body.goal_id))) {
    errors.push('Invalid goal_id');
  }
  if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    errors.push('Invalid date format');
  }
  if (body.duration_mins && (!Number.isInteger(Number(body.duration_mins)) || body.duration_mins < 0)) {
    errors.push('Invalid duration');
  }
  return errors;
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/uploads/');
  },
  filename: (req, file, cb) => {
    // Create unique filename: timestamp-originalname
    const uniqueName = Date.now() + '-' + file.originalname;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    // Only allow image files
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('public/uploads'));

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

// Get all entries (with optional limit)
app.get('/api/entries', (req, res) => {
  const limit = req.query.limit;
  const limitValue = limit === 'ALL' || !limit ? -1 : parseInt(limit, 10);
  
  if (isNaN(limitValue)) {
    return res.status(400).json({ error: 'Invalid limit parameter' });
  }
  
  const sql = `
    SELECT
      entries.*,
      goals.name as goal_name,
      goals.target_frequency
    FROM entries
    JOIN goals ON entries.goal_id = goals.id
    ORDER BY entries.date DESC, entries.created_at DESC
    LIMIT ?
  `;

  db.all(sql, [limitValue], (err, rows) => {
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

// Upload progress photo
app.post('/api/photos', upload.single('photo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const { week_start_date, notes } = req.body;
  const file_path = '/uploads/' + req.file.filename;

  const sql = `
    INSERT INTO progress_photos (week_start_date, file_path, notes)
    VALUES (?, ?, ?)
  `;

  db.run(sql, [week_start_date, file_path, notes], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json({
        id: this.lastID,
        file_path: file_path,
        message: 'Photo uploaded successfully!'
      });
    }
  });
});

// Get all progress photos
app.get('/api/photos', (req, res) => {
  const sql = `
    SELECT * FROM progress_photos
    ORDER BY week_start_date DESC
  `;

  db.all(sql, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows);
    }
  });
});

// Delete a progress photo
app.delete('/api/photos/:id', (req, res) => {
  const { id } = req.params;

  db.get('SELECT file_path FROM progress_photos WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    db.run('DELETE FROM progress_photos WHERE id = ?', [id], (err) => {
      if (err) {
        res.status(500).json({ error: err.message });
      } else {
        const fs = require('fs');
        const filePath = path.join(__dirname, 'public', row.file_path);
        fs.unlink(filePath, (err) => {
          if (err) console.error('Error deleting file:', err);
        });

        res.json({ message: 'Photo deleted successfully' });
      }
    });
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Max size is 5MB.' });
    }
    return res.status(400).json({ error: err.message });
  }

  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Goal tracker running on port ${PORT}`);
    console.log(`Local: http://localhost:${PORT}`);
});