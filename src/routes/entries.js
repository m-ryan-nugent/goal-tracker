const express = require('express');
const router = express.Router();
const Entry = require('../models/Entry');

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
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete entry
router.delete('/:id', async (req, res) => {
    try {
        const result = await Entry.delete(req.params.id);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;