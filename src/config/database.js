const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Create/connect to database
const dbPath = path.join(__dirname, '../../database/goals.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
        process.exit(1);
    } else {
        console.log('Connected to SQLite database');
        initializeDatabase();
    }
});

// Create tables if they don't exist
function initializeDatabase() {
    db.serialize(() => {
        // Goals table
        db.run(`
            CREATE TABLE IF NOT EXISTS goals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                target_frequency TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Entries table (for daily tracking)
        db.run(`
            CREATE TABLE IF NOT EXISTS entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                goal_id INTEGER NOT NULL,
                date DATE NOT NULL,
                completed BOOLEAN DEFAULT 0,
                duration_mins INTEGER,
                notes TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (goal_id) REFERENCES goals(id),
                UNIQUE(goal_id, date)
            )
        `);

        // Photos table (for weekly progress photos)
        db.run(`
            CREATE TABLE IF NOT EXISTS progress_photos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                week_start_date DATE NOT NULL,
                file_path TEXT NOT NULL,
                notes TEXT,
                weight_lbs REAL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Streaks table (for tracking goal streaks)
        db.run(`
            CREATE TABLE IF NOT EXISTS streaks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                goal_id INTEGER NOT NULL UNIQUE,
                current_streak INTEGER DEFAULT 0,
                longest_streak INTEGER DEFAULT 0,
                last_completed_date DATE,
                streak_start_date DATE,
                grace_period_active BOOLEAN DEFAULT 0,
                grace_period_date DATE,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE CASCADE
            )
        `);

        // Add indexes for frequently queried columns
        db.run(`CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(date)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_entries_goal_id ON entries(goal_id)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_photos_week_start ON progress_photos(week_start_date)`);
        db.run(`CREATE INDEX IF NOT EXISTS idx_streaks_goal_id ON streaks(goal_id)`);

        console.log('Database tables initialized');
    });
}

module.exports = db;