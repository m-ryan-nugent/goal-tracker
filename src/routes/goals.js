const express = require('express');
const router = express.Router();
const Goal = require('../models/Goal');

// Get all goals
router.get('/', async (req, res) => {
    try {
        const goals = await Goal.getAll();
        res.json(goals);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get goal by ID
router.get('/:id', async (req, res) => {
    try {
        const goal = await Goal.getById(req.params.id);
        if (goal) {
            res.json(goal);
        } else {
            res.status(404).json({ error: 'Goal not found' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create new goal
router.post('/', async (req, res) => {
    try {
        const { name, target_frequency } = req.body;
        const goal = await Goal.create(name, target_frequency );
        res.json(goal);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update goal
router.put('/:id', async (req, res) => {
    try {
        const { name, target_frequency } = req.body;
        const goal = await Goal.update(req.params.id, name, target_frequency);
        res.json(goal);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete goal
router.delete('/:id', async (req, res) => {
    try {
        const result = await Goal.delete(req.params.id);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;