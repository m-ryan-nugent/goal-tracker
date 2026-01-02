const db = require('../config/database');

class Goal {
    static getAll() {
        return new Promise((resolve, reject) => {
            db.all('SELECT * FROM goals', (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    static getById(id) {
        return new Promise((resolve, reject) => {
            db.get('SELECT * FROM goals WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    static create(name, targetFrequency) {
        return new Promise((resolve, reject) => {
            const sql = 'INSERT INTO goals (name, target_frequency) VALUES (?, ?)';
            db.run(sql, [name, targetFrequency], function(err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, name, target_frequency: targetFrequency });
            });
        });
    }

    static update(id, name, targetFrequency) {
        return new Promise((resolve, reject) => {
            const sql = 'UPDATE goals SET name = ?, target_frequency = ? WHERE id = ?';
            db.run(sql, [name, targetFrequency, id], function(err) {
                if (err) reject(err);
                else resolve({ id, name, target_frequency: targetFrequency });
            });
        });
    }

    static delete(id) {
        return new Promise((resolve, reject) => {
            db.run('DELETE FROM goals WHERE id = ?', [id], function(err) {
                if (err) reject(err);
                else resolve({ deleted: this.changes });
            });
        });
    }
}

module.exports = Goal;