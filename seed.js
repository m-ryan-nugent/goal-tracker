const db = require('./database');

// Initial goals
const goals = [
    { name: 'Gym', target_frequency: '3x per week' },
    { name: 'Reading', target_frequency: 'Daily (15 mins)' },
    { name: 'Healthy Meal', target_frequency: '5x per week' },
    { name: 'Journal', target_frequency: '3x per week' }
];

// Insert goals
db.serialize(() => {
    // First, check if goals already exist
    db.get('SELECT COUNT(*) AS count FROM goals', (err, row) => {
        if (row.count === 0) {
            const stmt = db.prepare('INSERT INTO goals (name, target_frequency) VALUES (?, ?)');

            goals.forEach(goal => {
                stmt.run(goal.name, goal.target_frequency);
            });

            stmt.finalize(() => {
                console.log('✅ Goals seeded successfully!');

                // Display the goals
                db.all('SELECT * FROM goals', (err, rows) => {
                    console.log('\nYour goals:');
                    rows.forEach(row => {
                        console.log(`- ${row.name} (${row.target_frequency})`);
                    });

                    db.close();
                });
            });
        } else {
            console.log('Goals already exist in database');
            db.close();
        }
    });
});