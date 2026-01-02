const db = require('../config/database');

class Entry {
    static getAll(limit = null) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT
                    entries.*,
                    goals.name as goal_name,
                    goals.target_frequency
                FROM entries
                JOIN goals ON entries.goal_id = goals.id
                ORDER BY entries.date DESC, entries.created_at DESC
                ${limit ? `LIMIT ${parseInt(limit, 10)}` : ''}
            `;

            db.all(sql, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    static getByWeek() {
        return new Promise((resolve, reject) => {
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
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    static getWeeklySummary() {
        return new Promise((resolve, reject) => {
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
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    static create(goalId, date, completed, durationMins, notes) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO entries (goal_id, date, completed, duration_mins, notes)
                VALUES (?, ?, ?, ?, ?)
            `;

            db.run(sql, [goalId, date, completed ? 1 : 0, durationMins, notes], function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, message: 'Entry logged successfully!' });
            });
        });
    }

    static getById(id) {
        return new Promise((resolve, reject) => {
            db.get('SELECT * FROM entries WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    static delete(id) {
        return new Promise((resolve, reject) => {
            db.run('DELETE FROM entries WHERE id = ?', [id], function(err) {
                if (err) reject(err);
                else resolve({ deleted: this.changes });
            });
        });
    }
}

module.exports = Entry;