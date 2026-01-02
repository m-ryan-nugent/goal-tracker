const express = require('express');
const router = express.Router();
const Streak = require('../models/Streak');

// Get all streaks
router.get('/', async (req, res) => {
    try {
        const streaks = await Streak.getAll();
        res.json(streaks);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get streak for a specific goal
router.get('/goal/:goalId', async (req, res) => {
    try {
        const streak = await Streak.getByGoalId(req.params.goalId);
        if (streak) {
            streak.motivational_message = Streak.getMotivationalMessage(
                streak.current_streak, 
                streak.grace_period_active
            );
            res.json(streak);
        } else {
            res.json({ 
                goal_id: req.params.goalId,
                current_streak: 0, 
                longest_streak: 0,
                grace_period_active: false,
                motivational_message: Streak.getMotivationalMessage(0, false)
            });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Recalculate streak for a specific goal
router.post('/recalculate/:goalId', async (req, res) => {
    try {
        const result = await Streak.calculateStreak(req.params.goalId);
        result.motivational_message = Streak.getMotivationalMessage(
            result.current_streak,
            result.grace_period_active
        );
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Recalculate all streaks
router.post('/recalculate', async (req, res) => {
    try {
        const results = await Streak.recalculateAll();
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get calendar data for a goal
router.get('/calendar/:goalId', async (req, res) => {
    try {
        const months = parseInt(req.query.months, 10) || 3;
        const calendarData = await Streak.getCalendarData(req.params.goalId, months);
        res.json(calendarData);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all streaks with motivational messages (for display)
router.get('/summary', async (req, res) => {
    try {
        const streaks = await Streak.getAll();
        const summary = streaks.map(streak => ({
            ...streak,
            motivational_message: Streak.getMotivationalMessage(
                streak.current_streak,
                streak.grace_period_active
            )
        }));
        res.json(summary);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
