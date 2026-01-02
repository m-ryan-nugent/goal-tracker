const express = require('express');
const router = express.Router();
const Entry = require('../models/Entry');
const Streak = require('../models/Streak');

// Get all entries
router.get('/', async (req, res) => {
    try {
        const limit = req.query.limit === 'ALL' ? null : req.query.limit;
        const entries = await Entry.getAll(limit);
        res.json(entries);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get entries for current week
router.get('/week', async (req, res) => {
    try {
        const entries = await Entry.getByWeek();
        res.json(entries);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get weekly summary
router.get('/summary/week', async (req, res) => {
    try {
        const summary = await Entry.getWeeklySummary();
        res.json(summary);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create new entry
router.post('/', async (req, res) => {
    try {
        const { goal_id, date, completed, duration_mins, notes } = req.body;
        const result = await Entry.create(goal_id, date, completed, duration_mins, notes);
        
        // Recalculate streak for this goal
        await Streak.calculateStreak(goal_id);
        
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete entry
router.delete('/:id', async (req, res) => {
    try {
        // First get the entry to know which goal's streak to recalculate
        const entry = await Entry.getById(req.params.id);
        const goalId = entry ? entry.goal_id : null;
        
        const result = await Entry.delete(req.params.id);
        
        // Recalculate streak for this goal if we found the entry
        if (goalId) {
            await Streak.calculateStreak(goalId);
        }
        
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;