const Goal = require('./src/models/Goal');

const goals = [
    { name: 'Gym', target_frequency: '3x per week' },
    { name: 'Reading', target_frequency: 'Daily (15 mins)' },
    { name: 'Journal', target_frequency: 'Daily (15 mins)' }
];

async function seedGoals() {
    try {
        const existingGoals = await Goal.getAll();

        if (existingGoals.length === 0) {
            for (const goal of goals) {
                await Goal.create(goal.name, goal.target_frequency);
            }

            console.log('Goals seeded successfully!');

            const allGoals = await Goal.getAll();
            console.log('\nYour goals:');
            allGoals.forEach(goal => {
                console.log(`- ${goal.name} (${goal.target_frequency})`);
            });
        } else {
            console.log('Goals already exist in database.');
        }

        process.exit(0);
    } catch (error) {
        console.error('Error seeding goals:', error);
        process.exit(1);
    }
}

seedGoals();