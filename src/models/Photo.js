const db = require('../config/database');

class Photo {
    static getAll() {
        return new Promise((resolve, reject) => {
            const sql = 'SELECT * FROM progress_photos ORDER BY week_start_date DESC';
            db.all(sql, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    static getById(id) {
        return new Promise((resolve, reject) => {
            db.get('SELECT * FROM progress_photos WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    static create(weekStartDate, filePath, weightLbs, notes) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO progress_photos (week_start_date, file_path, weight_lbs, notes)
                VALUES (?, ?, ?, ?)
            `;

            db.run(sql, [weekStartDate, filePath, weightLbs, notes], function(err) {
                if (err) reject(err);
                else resolve({
                    id: this.lastID,
                    file_path: filePath,
                    weight_lbs: weightLbs,
                    message: 'Photo uploaded successfully!'
                });
            });
        });
    }

    static update(id, weekStartDate, weightLbs, notes) {
        return new Promise((resolve, reject) => {
            const sql = `
                UPDATE progress_photos
                SET week_start_date = ?, weight_lbs = ?, notes = ?
                WHERE id = ?
            `;

            db.run(sql, [weekStartDate, weightLbs, notes, id], function(err) {
                if (err) reject(err);
                else resolve({
                    id,
                    week_start_date: weekStartDate,
                    weight_lbs: weightLbs,
                    notes,
                    message: 'Photo updated successfully!'
                });
            });
        });
    }

    static delete(id) {
        return new Promise((resolve, reject) => {
            db.run('DELETE FROM progress_photos WHERE id = ?', [id], function(err) {
                if (err) reject(err);
                else resolve({ deleted: this.changes });
            });
        });
    }

    static getWeightHistory() {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT week_start_date, weight_lbs
                FROM progress_photos
                WHERE weight_lbs IS NOT NULL
                ORDER BY week_start_date ASC
            `;

            db.all(sql, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }
}

module.exports = Photo;