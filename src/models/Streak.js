const db = require('../config/database');

class Streak {
    // Get all streaks with goal info
    static getAll() {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT 
                    streaks.*,
                    goals.name as goal_name,
                    goals.target_frequency
                FROM streaks
                JOIN goals ON streaks.goal_id = goals.id
                ORDER BY streaks.current_streak DESC
            `;
            db.all(sql, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    // Get streak for a specific goal
    static getByGoalId(goalId) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT 
                    streaks.*,
                    goals.name as goal_name,
                    goals.target_frequency
                FROM streaks
                JOIN goals ON streaks.goal_id = goals.id
                WHERE streaks.goal_id = ?
            `;
            db.get(sql, [goalId], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    // Initialize streak record for a goal (if doesn't exist)
    static initializeForGoal(goalId) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT OR IGNORE INTO streaks (goal_id, current_streak, longest_streak)
                VALUES (?, 0, 0)
            `;
            db.run(sql, [goalId], function(err) {
                if (err) reject(err);
                else resolve({ goal_id: goalId });
            });
        });
    }

    // Parse target frequency to determine goal type
    static parseFrequency(targetFrequency) {
        if (!targetFrequency) return { type: 'daily', target: 1 };
        
        const freq = targetFrequency.toLowerCase();
        
        // Check for "Xx per week" pattern
        const weeklyMatch = freq.match(/(\d+)x?\s*(per|\/)\s*week/i);
        if (weeklyMatch) {
            return { type: 'weekly', target: parseInt(weeklyMatch[1], 10) };
        }
        
        // Check for daily pattern
        if (freq.includes('daily') || freq.includes('every day')) {
            return { type: 'daily', target: 1 };
        }
        
        // Default to daily
        return { type: 'daily', target: 1 };
    }

    // Get the start of the week (Sunday) for a given date
    static getWeekStart(date) {
        const d = new Date(date);
        const day = d.getDay();
        d.setDate(d.getDate() - day);
        d.setHours(0, 0, 0, 0);
        return d;
    }

    // Calculate streak for a goal
    static async calculateStreak(goalId) {
        return new Promise(async (resolve, reject) => {
            try {
                // Get goal info
                const goalSql = 'SELECT * FROM goals WHERE id = ?';
                const goal = await new Promise((res, rej) => {
                    db.get(goalSql, [goalId], (err, row) => {
                        if (err) rej(err);
                        else res(row);
                    });
                });

                if (!goal) {
                    return resolve({ current_streak: 0, longest_streak: 0 });
                }

                // Get all entries for this goal, sorted by date descending
                const entriesSql = `
                    SELECT date FROM entries 
                    WHERE goal_id = ? AND completed = 1 AND date <= date('now')
                    ORDER BY date DESC
                `;
                const entries = await new Promise((res, rej) => {
                    db.all(entriesSql, [goalId], (err, rows) => {
                        if (err) rej(err);
                        else res(rows);
                    });
                });

                if (entries.length === 0) {
                    await this.updateStreak(goalId, 0, 0, null, null, false, null);
                    return resolve({ 
                        current_streak: 0, 
                        longest_streak: 0,
                        grace_period_active: false
                    });
                }

                const frequency = this.parseFrequency(goal.target_frequency);
                let result;

                if (frequency.type === 'daily') {
                    result = this.calculateDailyStreak(entries);
                } else {
                    result = this.calculateWeeklyStreak(entries, frequency.target);
                }

                // Update the streak in database
                await this.updateStreak(
                    goalId,
                    result.current_streak,
                    result.longest_streak,
                    result.last_completed_date,
                    result.streak_start_date,
                    result.grace_period_active,
                    result.grace_period_date
                );

                resolve(result);
            } catch (err) {
                reject(err);
            }
        });
    }

    // Calculate streak for daily goals
    static calculateDailyStreak(entries) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStr = today.toISOString().split('T')[0];

        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        // Create a Set of entry dates for quick lookup
        const entryDates = new Set(entries.map(e => e.date));

        let currentStreak = 0;
        let longestStreak = 0;
        let streakStartDate = null;
        let lastCompletedDate = entries[0]?.date || null;
        let graceActive = false;
        let graceDate = null;

        // Determine starting point for current streak
        let checkDate;
        if (entryDates.has(todayStr)) {
            // Completed today - start from today
            checkDate = new Date(today);
        } else if (entryDates.has(yesterdayStr)) {
            // Didn't complete today but did yesterday - grace period active
            checkDate = new Date(yesterday);
            graceActive = true;
            graceDate = todayStr;
        } else {
            // Neither today nor yesterday - streak is broken, but calculate longest
            currentStreak = 0;
        }

        // Calculate current streak
        if (checkDate) {
            while (true) {
                const dateStr = checkDate.toISOString().split('T')[0];
                if (entryDates.has(dateStr)) {
                    currentStreak++;
                    streakStartDate = dateStr;
                    checkDate.setDate(checkDate.getDate() - 1);
                } else {
                    break;
                }
            }
        }

        // Calculate longest streak ever (scan all entries)
        let tempStreak = 0;
        let sortedDates = Array.from(entryDates).sort().reverse();
        
        for (let i = 0; i < sortedDates.length; i++) {
            if (i === 0) {
                tempStreak = 1;
            } else {
                const curr = new Date(sortedDates[i]);
                const prev = new Date(sortedDates[i - 1]);
                const diffDays = Math.round((prev - curr) / (1000 * 60 * 60 * 24));
                
                if (diffDays === 1) {
                    tempStreak++;
                } else {
                    longestStreak = Math.max(longestStreak, tempStreak);
                    tempStreak = 1;
                }
            }
        }
        longestStreak = Math.max(longestStreak, tempStreak, currentStreak);

        return {
            current_streak: currentStreak,
            longest_streak: longestStreak,
            last_completed_date: lastCompletedDate,
            streak_start_date: streakStartDate,
            grace_period_active: graceActive,
            grace_period_date: graceDate
        };
    }

    // Calculate streak for weekly goals (e.g., 3x per week)
    static calculateWeeklyStreak(entries, targetPerWeek) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Group entries by week
        const weeklyEntries = new Map();
        entries.forEach(entry => {
            const weekStart = this.getWeekStart(entry.date);
            const weekKey = weekStart.toISOString().split('T')[0];
            if (!weeklyEntries.has(weekKey)) {
                weeklyEntries.set(weekKey, 0);
            }
            weeklyEntries.set(weekKey, weeklyEntries.get(weekKey) + 1);
        });

        // Get current week info
        const currentWeekStart = this.getWeekStart(today);
        const currentWeekKey = currentWeekStart.toISOString().split('T')[0];
        const currentWeekEntries = weeklyEntries.get(currentWeekKey) || 0;

        // Last week info
        const lastWeekStart = new Date(currentWeekStart);
        lastWeekStart.setDate(lastWeekStart.getDate() - 7);
        const lastWeekKey = lastWeekStart.toISOString().split('T')[0];
        const lastWeekEntries = weeklyEntries.get(lastWeekKey) || 0;

        let currentStreak = 0;
        let longestStreak = 0;
        let graceActive = false;
        let graceDate = null;
        let streakStartDate = null;
        let lastCompletedDate = entries[0]?.date || null;

        // Sort weeks descending
        const sortedWeeks = Array.from(weeklyEntries.keys()).sort().reverse();

        // Determine if current week is complete
        const currentWeekComplete = currentWeekEntries >= targetPerWeek;
        const lastWeekComplete = lastWeekEntries >= targetPerWeek;

        // Start checking from the appropriate week
        let startIndex = 0;
        if (sortedWeeks[0] === currentWeekKey) {
            if (currentWeekComplete) {
                // Current week target met - streak is active
                startIndex = 0;
            } else if (lastWeekComplete) {
                // Current week not met but last week was - grace period
                graceActive = true;
                graceDate = currentWeekKey;
                startIndex = 1;
            } else {
                currentStreak = 0;
                startIndex = -1; // Skip current streak calculation
            }
        } else if (sortedWeeks[0] === lastWeekKey && lastWeekComplete) {
            // Last entry was last week and target was met - grace period
            graceActive = true;
            graceDate = currentWeekKey;
            startIndex = 0;
        }

        // Calculate current streak (consecutive weeks meeting target)
        if (startIndex >= 0) {
            for (let i = startIndex; i < sortedWeeks.length; i++) {
                const weekKey = sortedWeeks[i];
                const count = weeklyEntries.get(weekKey);
                
                if (count >= targetPerWeek) {
                    currentStreak++;
                    streakStartDate = weekKey;
                    
                    // Check if next week is consecutive
                    if (i + 1 < sortedWeeks.length) {
                        const nextWeek = new Date(sortedWeeks[i + 1]);
                        const thisWeek = new Date(weekKey);
                        const diffDays = Math.round((thisWeek - nextWeek) / (1000 * 60 * 60 * 24));
                        if (diffDays !== 7) {
                            break;
                        }
                    }
                } else {
                    break;
                }
            }
        }

        // Calculate longest streak ever
        let tempStreak = 0;
        for (let i = 0; i < sortedWeeks.length; i++) {
            const weekKey = sortedWeeks[i];
            const count = weeklyEntries.get(weekKey);
            
            if (count >= targetPerWeek) {
                tempStreak++;
                
                // Check if next week is consecutive
                if (i + 1 < sortedWeeks.length) {
                    const nextWeek = new Date(sortedWeeks[i + 1]);
                    const thisWeek = new Date(weekKey);
                    const diffDays = Math.round((thisWeek - nextWeek) / (1000 * 60 * 60 * 24));
                    if (diffDays !== 7) {
                        longestStreak = Math.max(longestStreak, tempStreak);
                        tempStreak = 0;
                    }
                }
            } else {
                longestStreak = Math.max(longestStreak, tempStreak);
                tempStreak = 0;
            }
        }
        longestStreak = Math.max(longestStreak, tempStreak, currentStreak);

        return {
            current_streak: currentStreak,
            longest_streak: longestStreak,
            last_completed_date: lastCompletedDate,
            streak_start_date: streakStartDate,
            grace_period_active: graceActive,
            grace_period_date: graceDate
        };
    }

    // Update streak in database
    static updateStreak(goalId, currentStreak, longestStreak, lastCompletedDate, streakStartDate, graceActive, graceDate) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO streaks (goal_id, current_streak, longest_streak, last_completed_date, streak_start_date, grace_period_active, grace_period_date, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
                ON CONFLICT(goal_id) DO UPDATE SET
                    current_streak = excluded.current_streak,
                    longest_streak = CASE 
                        WHEN excluded.longest_streak > streaks.longest_streak 
                        THEN excluded.longest_streak 
                        ELSE streaks.longest_streak 
                    END,
                    last_completed_date = excluded.last_completed_date,
                    streak_start_date = excluded.streak_start_date,
                    grace_period_active = excluded.grace_period_active,
                    grace_period_date = excluded.grace_period_date,
                    updated_at = datetime('now')
            `;
            db.run(sql, [goalId, currentStreak, longestStreak, lastCompletedDate, streakStartDate, graceActive ? 1 : 0, graceDate], function(err) {
                if (err) reject(err);
                else resolve({ goal_id: goalId, current_streak: currentStreak, longest_streak: longestStreak });
            });
        });
    }

    // Recalculate all streaks
    static async recalculateAll() {
        return new Promise(async (resolve, reject) => {
            try {
                const goalsSql = 'SELECT id FROM goals';
                const goals = await new Promise((res, rej) => {
                    db.all(goalsSql, (err, rows) => {
                        if (err) rej(err);
                        else res(rows);
                    });
                });

                const results = [];
                for (const goal of goals) {
                    const result = await this.calculateStreak(goal.id);
                    results.push({ goal_id: goal.id, ...result });
                }

                resolve(results);
            } catch (err) {
                reject(err);
            }
        });
    }

    // Get streak history/calendar data for a goal
    static getCalendarData(goalId, months = 3) {
        return new Promise((resolve, reject) => {
            const startDate = new Date();
            startDate.setMonth(startDate.getMonth() - months);
            const startDateStr = startDate.toISOString().split('T')[0];

            const sql = `
                SELECT date, completed, duration_mins, notes
                FROM entries
                WHERE goal_id = ? AND date >= ?
                ORDER BY date ASC
            `;

            db.all(sql, [goalId, startDateStr], (err, rows) => {
                if (err) reject(err);
                else {
                    // Convert to map for easy lookup
                    const calendarData = {};
                    rows.forEach(row => {
                        calendarData[row.date] = {
                            completed: row.completed,
                            duration_mins: row.duration_mins,
                            notes: row.notes
                        };
                    });
                    resolve(calendarData);
                }
            });
        });
    }

    // Get motivational message based on streak
    static getMotivationalMessage(streak, isGracePeriod) {
        if (isGracePeriod) {
            return "⚠️ Don't break your streak! Complete today to keep it going!";
        }
        
        if (streak === 0) {
            return "🌱 Start your streak today! Every journey begins with a single step.";
        } else if (streak === 1) {
            return "🎯 Great start! Keep it up tomorrow!";
        } else if (streak < 7) {
            return `🔥 ${streak} days strong! You're building momentum!`;
        } else if (streak < 14) {
            return `💪 ${streak} days! You're forming a real habit!`;
        } else if (streak < 30) {
            return `⭐ ${streak} days! You're on fire! Keep pushing!`;
        } else if (streak < 60) {
            return `🏆 ${streak} days! You're a streak champion!`;
        } else if (streak < 100) {
            return `👑 ${streak} days! Incredible dedication!`;
        } else {
            return `🚀 ${streak} days! You're absolutely unstoppable!`;
        }
    }
}

module.exports = Streak;
