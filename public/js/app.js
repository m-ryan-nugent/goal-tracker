let selectedGoalId = null;
let goals = [];
let allEntries = [];
let currentFilter = 'all';
let streaksData = [];

// Set today's date
const today = new Date().toISOString().split('T')[0];

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('date').value = today;
    document.getElementById('photoDate').value = today;
    document.getElementById('todayDate').textContent = new Date().toLocaleDateString();

    loadGoals();
});

// Tab switching
function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    const tabs = ['log', 'progress', 'streaks', 'photos', 'history', 'goals'];
    const index = tabs.indexOf(tab);

    document.querySelector(`.tab:nth-child(${index + 1})`).classList.add('active');
    document.getElementById(`${tab}Tab`).classList.add('active');

    if (tab === 'progress') loadProgress();
    if (tab === 'streaks') loadStreaks();
    if (tab === 'photos') loadPhotos();
    if (tab === 'history') loadAllEntries();
    if (tab === 'goals') loadManageGoals();
}

// Load goals
async function loadGoals() {
    try {
        const response = await fetch('/api/goals');
        goals = await response.json();

        const streaksResponse = await fetch('/api/streaks/summary');
        streaksData = await streaksResponse.json();

        const goalList = document.getElementById('goalList');

        if (goals.length === 0) {
            goalList.innerHTML = '<p>No goals yet. Go to Goals tab to create one!</p>';
        } else {
            goalList.innerHTML = goals.map(goal => {
                const streak = streaksData.find(s => s.goal_id === goal.id);
                const currentStreak = streak ? streak.current_streak : 0;
                const graceActive = streak ? streak.grace_period_active : false;
                
                let streakDisplay = '';
                if (currentStreak > 0) {
                    streakDisplay = `<span class="goal-streak ${graceActive ? 'grace-active' : ''}">🔥 ${currentStreak} day${currentStreak !== 1 ? 's' : ''}</span>`;
                } else if (graceActive) {
                    streakDisplay = `<span class="goal-streak grace-active">⚠️ Streak at risk!</span>`;
                }
                
                return `
                    <div class="goal-item" onclick="selectGoal(${goal.id})">
                        <div class="goal-header">
                            <div class="goal-name">${goal.name}</div>
                            ${streakDisplay}
                        </div>
                        <div class="goal-target">Target: ${goal.target_frequency}</div>
                    </div>
                `;
            }).join('');

            // Create filter buttons for history tab
            const filterDiv = document.getElementById('filterButtons');
            const filterButtons = goals.map(goal => 
                `<button class="filter-btn" data-goal-id="${goal.id}" onclick="filterEntries(${goal.id}, event)">${goal.name}</button>`
            ).join('');
            filterDiv.innerHTML = `
                <button class="filter-btn" data-goal-id="all" onclick="filterEntries('all', event)">All</button>
                ${filterButtons}
            `;

            // Populate calendar goal selector
            const calendarSelect = document.getElementById('calendarGoalSelect');
            if (calendarSelect) {
                calendarSelect.innerHTML = '<option value="">-- Select a goal --</option>' +
                    goals.map(goal => `<option value="${goal.id}">${goal.name}</option>`).join('');
            }
        }
    } catch (error) {
        document.getElementById('goalList').innerHTML =
            `<p style="color: red;">Error loading goals: ${error.message}</p>`;
    }
}

// Select a goal
function selectGoal(goalId) {
    selectedGoalId = goalId;

    document.querySelectorAll('.goal-item').forEach(item => {
        item.classList.remove('selected');
    });
    event.target.closest('.goal-item').classList.add('selected');

    document.getElementById('submitBtn').disabled = false;
}

// Handle entry form submission
document.addEventListener('DOMContentLoaded', () => {
    const entryForm = document.getElementById('entryForm');
    if (entryForm) {
        entryForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!selectedGoalId) {
                showError('Please select a goal first', 'errorMessage');
                return;
            }

            const formData = {
                goal_id: selectedGoalId,
                date: document.getElementById('date').value,
                completed: true,
                duration_mins: document.getElementById('duration').value || null,
                notes: document.getElementById('notes').value || null
            };

            try {
                const response = await fetch('/api/entries', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(formData)
                });

                const result = await response.json();

                if (response.ok) {
                    showSuccess(result.message, 'successMessage');

                    document.getElementById('duration').value = '';
                    document.getElementById('notes').value = '';

                    document.querySelectorAll('.goal-item').forEach(item => {
                        item.classList.remove('selected');
                    });
                    selectedGoalId = null;
                    document.getElementById('submitBtn').disabled = true;
                    
                    // Refresh goals to update streak display
                    await loadGoals();
                } else {
                    showError(result.error, 'errorMessage');
                }
            } catch (error) {
                showError('Error logging entry: ' + error.message, 'errorMessage');
            }
        });
    }
});

// Handle photo form submission
document.addEventListener('DOMContentLoaded', () => {
  const photoForm = document.getElementById('photoForm');
  if (photoForm) {
    photoForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const formData = new FormData();
      formData.append('photo', document.getElementById('photoFile').files[0]);
      formData.append('week_start_date', document.getElementById('photoDate').value);

      const weightValue = document.getElementById('photoWeight').value;
      if (weightValue) {
        formData.append('weight_lbs', weightValue);
      }

      const notesValue = document.getElementById('photoNotes').value;
      if (notesValue) {
        formData.append('notes', notesValue);
      }

      try {
        const response = await fetch('/api/photos', {
          method: 'POST',
          body: formData
        });

        const result = await response.json();

        if (response.ok) {
          showSuccess(result.message, 'photoSuccessMessage');
          
          document.getElementById('photoFile').value = '';
          document.getElementById('photoWeight').value = '';
          document.getElementById('photoNotes').value = '';
          
          loadPhotos();
        } else {
          showError(result.error, 'photoErrorMessage');
        }
      } catch (error) {
        showError('Error uploading photo: ' + error.message, 'photoErrorMessage');
      }
    });
  }
});

// Load progress data
async function loadProgress() {
    await loadWeeklySummary();
    await loadWeekEntries();
}

// Load weekly summary
async function loadWeeklySummary() {
    try {
        const response = await fetch('/api/entries/summary/week');
        const summary = await response.json();

        const summaryDiv = document.getElementById('weeklySummary');

        if (summary.length === 0) {
            summaryDiv.innerHTML = '<p>No data for this week yet.</p>';
        } else {
            summaryDiv.innerHTML = summary.map(item => {
                const durationText = item.total_duration ? ` (${item.total_duration} mins total)` : '';
                
                // Find streak for this goal
                const streak = streaksData.find(s => s.goal_id === item.id);
                const currentStreak = streak ? streak.current_streak : 0;
                const graceActive = streak ? streak.grace_period_active : false;
                
                let streakDisplay = '';
                if (currentStreak > 0 || graceActive) {
                    const streakClass = graceActive ? 'grace-active' : '';
                    streakDisplay = `<div class="summary-streak ${streakClass}">🔥 ${currentStreak} day streak${graceActive ? ' ⚠️' : ''}</div>`;
                }

                return `
                    <div class="summary-item">
                        <div class="summary-goal">${item.name}</div>
                        <div class="summary-count">${item.count}x this week${durationText}</div>
                        <div class="summary-target">Target: ${item.target_frequency}</div>
                        ${streakDisplay}
                    </div>
                `;
            }).join('');
        }
    } catch (error) {
        document.getElementById('weeklySummary').innerHTML = 
            `<p style="color: red;">Error loading summary: ${error.message}</p>`;
    }
}

// Load this week's entries
async function loadWeekEntries() {
    try {
        const response = await fetch('/api/entries/week');
        const entries = await response.json();

        const entriesDiv = document.getElementById('weekEntries');

        if (entries.length === 0) {
            entriesDiv.innerHTML = '<p>No entries this week yet.</p>';
        } else {
            entriesDiv.innerHTML = renderEntries(entries);
        }
    } catch (error) {
        document.getElementById('weekEntries').innerHTML = 
            `<p style="color: red;">Error loading entries: ${error.message}</p>`;
    }
}

// Load all entries
async function loadAllEntries() {
  try {
    const response = await fetch('/api/entries');
    allEntries = await response.json();
    
    filterEntries(currentFilter);
  } catch (error) {
    document.getElementById('allEntries').innerHTML = 
      `<p style="color: red;">Error loading entries: ${error.message}</p>`;
  }
}

// Filter entries
function filterEntries(filter, event) {
  currentFilter = filter;
  
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.remove('active');
    if ((filter === 'all' && btn.textContent === 'All') ||
        (filter !== 'all' && btn.onclick && btn.onclick.toString().includes(filter))) {
      btn.classList.add('active');
    }
  });
  if (event && event.target) {
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
  }
  
  const entriesDiv = document.getElementById('allEntries');
  
  let filtered = allEntries;
  if (filter !== 'all') {
    filtered = allEntries.filter(entry => entry.goal_id === filter);
  }
  
  if (filtered.length === 0) {
    entriesDiv.innerHTML = '<p>No entries found.</p>';
  } else {
    entriesDiv.innerHTML = renderEntries(filtered);
  }
}

// Render entries helper
function renderEntries(entries) {
  return entries.map(entry => {
    const date = new Date(entry.date).toLocaleDateString();
    const durationText = entry.duration_mins 
      ? `${entry.duration_mins} minutes` 
      : 'No duration logged';
    
    return `
      <div class="entry-item">
        <div class="entry-header">
          <span class="entry-goal">${entry.goal_name}</span>
          <span class="entry-date">${date}</span>
        </div>
        <div class="entry-details">${durationText}</div>
        ${entry.notes ? `<div class="entry-notes">"${entry.notes}"</div>` : ''}
      </div>
    `;
  }).join('');
}

// Load photos
async function loadPhotos() {
  try {
    const response = await fetch('/api/photos');
    const photos = await response.json();
    
    const galleryDiv = document.getElementById('photoGallery');
    
    if (photos.length === 0) {
      galleryDiv.innerHTML = '<p>No photos yet. Upload your first progress photo!</p>';
    } else {
      const weights = photos.filter(p => p.weight_lbs).map(p => p.weight_lbs);
      const stats = calculateWeightStats(photos);
      
      galleryDiv.innerHTML = `
        ${stats.hasWeights ? `
          <div class="card" style="margin-bottom: 20px;">
            <h3>Weight Progress</h3>
            <div class="weight-stats">
              <div class="stat-item">
                <div class="stat-label">Current</div>
                <div class="stat-value">${stats.current} lbs</div>
              </div>
              <div class="stat-item">
                <div class="stat-label">Starting</div>
                <div class="stat-value">${stats.starting} lbs</div>
              </div>
              <div class="stat-item">
                <div class="stat-label">Change</div>
                <div class="stat-value ${stats.change < 0 ? 'negative' : stats.change > 0 ? 'positive' : ''}">${stats.change > 0 ? '+' : ''}${stats.change} lbs</div>
              </div>
              ${stats.lowest !== stats.current ? `
                <div class="stat-item">
                  <div class="stat-label">Lowest</div>
                  <div class="stat-value">${stats.lowest} lbs</div>
                </div>
              ` : ''}
            </div>
          </div>
        ` : ''}
        
        <div class="photo-grid">
          ${photos.map((photo, index) => {
            const date = new Date(photo.week_start_date).toLocaleDateString();
            const weightChange = index < photos.length - 1 && photo.weight_lbs && photos[index + 1].weight_lbs
              ? photo.weight_lbs - photos[index + 1].weight_lbs
              : null;
            
            return `
              <div class="photo-item" id="photo-${photo.id}">
                <img src="${photo.file_path}" alt="Progress photo from ${date}" loading="lazy">
                <div class="photo-info">
                  <div class="photo-date">Week of ${date}</div>
                  
                  ${photo.weight_lbs ? `
                    <div class="photo-weight">
                      ${photo.weight_lbs} lbs
                      ${weightChange !== null ? `
                        <span class="weight-change ${weightChange < 0 ? 'negative' : weightChange > 0 ? 'positive' : 'neutral'}">
                          ${weightChange > 0 ? '+' : ''}${weightChange.toFixed(1)} lbs
                        </span>
                      ` : ''}
                    </div>
                  ` : ''}
                  
                  ${photo.notes ? `<div class="photo-notes">"${photo.notes}"</div>` : ''}
                  
                  <div class="photo-actions">
                    <button onclick="editPhoto(${photo.id})">Edit</button>
                    <button class="btn-danger" onclick="deletePhoto(${photo.id})">Delete</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
  } catch (error) {
    document.getElementById('photoGallery').innerHTML = 
      `<p style="color: red;">Error loading photos: ${error.message}</p>`;
  }
}

// Calculate weight statistics
function calculateWeightStats(photos) {
  const photosWithWeight = photos.filter(p => p.weight_lbs != null && p.weight_lbs !== '');
  
  if (photosWithWeight.length === 0) {
    return { hasWeights: false };
  }

  const weights = photosWithWeight.map(p => parseFloat(p.weight_lbs));
  const current = parseFloat(photosWithWeight[0].weight_lbs);
  const starting = parseFloat(photosWithWeight[photosWithWeight.length - 1].weight_lbs);
  const lowest = Math.min(...weights);
  const change = current - starting;

  return {
    hasWeights: true,
    current: current.toFixed(1),
    starting: starting.toFixed(1),
    lowest: lowest.toFixed(1),
    change: change.toFixed(1)
  };
}

// Edit photo
function editPhoto(photoId) {
  const photoElement = document.getElementById(`photo-${photoId}`);
  const photoInfo = photoElement.querySelector('.photo-info');
  
  fetch(`/api/photos`)
    .then(res => res.json())
    .then(photos => {
      const photo = photos.find(p => p.id === photoId);
      
      photoElement.classList.add('edit-mode');
      photoInfo.innerHTML = `
        <form onsubmit="savePhotoEdit(event, ${photoId})" id="editForm-${photoId}">
          <div class="form-group">
            <label>Week Starting</label>
            <input type="date" id="editDate-${photoId}" value="${photo.week_start_date}" required>
          </div>
          
          <div class="form-group">
            <label>Weight (lbs)</label>
            <input type="number" step="0.1" id="editWeight-${photoId}" value="${photo.weight_lbs || ''}" placeholder="e.g., 185.5">
          </div>
          
          <div class="form-group">
            <label>Notes</label>
            <textarea id="editNotes-${photoId}" placeholder="Optional notes">${photo.notes || ''}</textarea>
          </div>
          
          <div class="edit-actions">
            <button type="submit">Save</button>
            <button type="button" class="btn-secondary" onclick="cancelPhotoEdit(${photoId})">Cancel</button>
          </div>
        </form>
      `;
    });
}

// Save photo edit
async function savePhotoEdit(event, photoId) {
  event.preventDefault();
  
  const date = document.getElementById(`editDate-${photoId}`).value;
  const weight = document.getElementById(`editWeight-${photoId}`).value;
  const notes = document.getElementById(`editNotes-${photoId}`).value;
  
  try {
    const response = await fetch(`/api/photos/${photoId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        week_start_date: date,
        weight_lbs: weight || null,
        notes: notes || null
      })
    });
    
    if (response.ok) {
      loadPhotos();
    } else {
      const result = await response.json();
      alert('Error updating photo: ' + result.error);
    }
  } catch (error) {
    alert('Error updating photo: ' + error.message);
  }
}

// Cancel photo edit
function cancelPhotoEdit(photoId) {
  loadPhotos();
}

// Delete photo
async function deletePhoto(photoId) {
  if (!confirm('Are you sure you want to delete this photo?')) {
    return;
  }

  try {
    const response = await fetch(`/api/photos/${photoId}`, {
      method: 'DELETE'
    });

    const result = await response.json();

    if (response.ok) {
      loadPhotos();
    } else {
      alert('Error deleting photo: ' + result.error);
    }
  } catch (error) {
    alert('Error deleting photo: ' + error.message);
  }
}

// Load streaks data for the Streaks tab
async function loadStreaks() {
  try {
    const response = await fetch('/api/streaks/summary');
    streaksData = await response.json();
    
    renderCurrentStreaks();
    renderLongestStreaks();
  } catch (error) {
    document.getElementById('currentStreaks').innerHTML = 
      `<p style="color: red;">Error loading streaks: ${error.message}</p>`;
  }
}

// Render current streaks
function renderCurrentStreaks() {
  const container = document.getElementById('currentStreaks');
  
  if (streaksData.length === 0) {
    container.innerHTML = '<p>No streaks yet. Start logging entries to build streaks!</p>';
    return;
  }
  
  // Sort by current streak descending
  const sorted = [...streaksData].sort((a, b) => b.current_streak - a.current_streak);
  
  container.innerHTML = sorted.map(streak => {
    const graceClass = streak.grace_period_active ? 'grace-active' : '';
    const streakEmoji = streak.current_streak >= 30 ? '👑' : 
                        streak.current_streak >= 14 ? '⭐' :
                        streak.current_streak >= 7 ? '💪' : '🔥';
    
    return `
      <div class="streak-card ${graceClass}">
        <div class="streak-header">
          <span class="streak-goal-name">${streak.goal_name}</span>
          <span class="streak-number">${streakEmoji} ${streak.current_streak}</span>
        </div>
        <div class="streak-label">${streak.current_streak === 1 ? 'day' : 'days'}</div>
        <div class="streak-message">${streak.motivational_message}</div>
        ${streak.grace_period_active ? '<div class="grace-warning">⚠️ Complete today to keep your streak!</div>' : ''}
      </div>
    `;
  }).join('');
}

// Render longest streaks (personal records)
function renderLongestStreaks() {
  const container = document.getElementById('longestStreaks');
  
  if (streaksData.length === 0) {
    container.innerHTML = '<p>No records yet.</p>';
    return;
  }
  
  // Sort by longest streak descending
  const sorted = [...streaksData].sort((a, b) => b.longest_streak - a.longest_streak);
  
  container.innerHTML = `
    <div class="records-list">
      ${sorted.map((streak, index) => {
        const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '🏅';
        return `
          <div class="record-item">
            <span class="record-medal">${medal}</span>
            <span class="record-goal">${streak.goal_name}</span>
            <span class="record-streak">${streak.longest_streak} days</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// Load streak calendar for a specific goal
async function loadStreakCalendar() {
  const goalId = document.getElementById('calendarGoalSelect').value;
  const container = document.getElementById('streakCalendar');
  
  if (!goalId) {
    container.innerHTML = '<p>Select a goal to view activity calendar</p>';
    return;
  }
  
  try {
    const response = await fetch(`/api/streaks/calendar/${goalId}?months=3`);
    const calendarData = await response.json();
    
    renderCalendar(calendarData);
  } catch (error) {
    container.innerHTML = `<p style="color: red;">Error loading calendar: ${error.message}</p>`;
  }
}

// Render activity calendar
function renderCalendar(calendarData) {
  const container = document.getElementById('streakCalendar');
  const today = new Date();
  const months = [];
  
  // Generate last 3 months
  for (let i = 2; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
    months.push({
      year: date.getFullYear(),
      month: date.getMonth(),
      name: date.toLocaleString('default', { month: 'long', year: 'numeric' })
    });
  }
  
  let html = '<div class="calendar-container">';
  
  months.forEach(monthData => {
    html += `<div class="calendar-month">`;
    html += `<div class="calendar-month-name">${monthData.name}</div>`;
    html += `<div class="calendar-grid">`;
    html += `<div class="calendar-day-header">S</div>`;
    html += `<div class="calendar-day-header">M</div>`;
    html += `<div class="calendar-day-header">T</div>`;
    html += `<div class="calendar-day-header">W</div>`;
    html += `<div class="calendar-day-header">T</div>`;
    html += `<div class="calendar-day-header">F</div>`;
    html += `<div class="calendar-day-header">S</div>`;
    
    const firstDay = new Date(monthData.year, monthData.month, 1);
    const lastDay = new Date(monthData.year, monthData.month + 1, 0);
    const startPadding = firstDay.getDay();
    
    // Empty cells for padding
    for (let i = 0; i < startPadding; i++) {
      html += `<div class="calendar-day empty"></div>`;
    }
    
    // Days of the month
    for (let day = 1; day <= lastDay.getDate(); day++) {
      const dateStr = `${monthData.year}-${String(monthData.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const hasEntry = calendarData[dateStr] && calendarData[dateStr].completed;
      const isToday = dateStr === today.toISOString().split('T')[0];
      const isFuture = new Date(dateStr) > today;
      
      let dayClass = 'calendar-day';
      if (hasEntry) dayClass += ' completed';
      if (isToday) dayClass += ' today';
      if (isFuture) dayClass += ' future';
      
      html += `<div class="${dayClass}" title="${dateStr}">${day}</div>`;
    }
    
    html += `</div></div>`;
  });
  
  html += '</div>';
  
  // Add legend
  html += `
    <div class="calendar-legend">
      <span class="legend-item"><span class="legend-dot completed"></span> Completed</span>
      <span class="legend-item"><span class="legend-dot today"></span> Today</span>
      <span class="legend-item"><span class="legend-dot"></span> No entry</span>
    </div>
  `;
  
  container.innerHTML = html;
}

// Utility functions
function showSuccess(message, elementId) {
  const successDiv = document.getElementById(elementId);
  successDiv.textContent = '✅ ' + message;
  successDiv.style.display = 'block';
  
  const errorId = elementId.replace('success', 'error').replace('Success', 'Error');
  const errorDiv = document.getElementById(errorId);
  if (errorDiv) {
    errorDiv.style.display = 'none';
  }
  
  setTimeout(() => {
    successDiv.style.display = 'none';
  }, 3000);
}

function showError(message, elementId) {
  const errorDiv = document.getElementById(elementId);
  errorDiv.textContent = '❌ ' + message;
  errorDiv.style.display = 'block';
  
  const successId = elementId.replace('error', 'success').replace('Error', 'Success');
  const successDiv = document.getElementById(successId);
  if (successDiv) {
    successDiv.style.display = 'none';
  }
  
  setTimeout(() => {
    errorDiv.style.display = 'none';
  }, 5000);
}

// Load goals for manage tab
function loadManageGoals() {
  const listDiv = document.getElementById('manageGoalsList');
  
  if (goals.length === 0) {
    listDiv.innerHTML = '<p>No goals yet. Create your first goal above!</p>';
  } else {
    listDiv.innerHTML = goals.map(goal => `
      <div class="manage-goal-item" id="goal-${goal.id}">
        <div class="goal-info">
          <div class="goal-name">${goal.name}</div>
          <div class="goal-target">Target: ${goal.target_frequency}</div>
        </div>
        <div class="goal-actions">
          <button class="btn-edit" onclick="editGoal(${goal.id})">Edit</button>
          <button class="btn-delete" onclick="deleteGoal(${goal.id})">Delete</button>
        </div>
      </div>
    `).join('');
  }
}

// Handle goal form submission
document.addEventListener('DOMContentLoaded', () => {
  const goalForm = document.getElementById('goalForm');
  if (goalForm) {
    goalForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const name = document.getElementById('goalName').value;
      const targetFrequency = document.getElementById('targetFrequency').value;
      
      try {
        const response = await fetch('/api/goals', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name,
            target_frequency: targetFrequency
          })
        });
        
        if (response.ok) {
          showSuccess('Goal created successfully!', 'goalSuccessMessage');
          document.getElementById('goalForm').reset();
          await loadGoals();
          loadManageGoals();
        } else {
          const error = await response.json();
          showError(error.error || 'Failed to create goal', 'goalErrorMessage');
        }
      } catch (error) {
        showError('Error creating goal: ' + error.message, 'goalErrorMessage');
      }
    });
  }
});

// Edit goal
function editGoal(goalId) {
  const goal = goals.find(g => g.id === goalId);
  const goalElement = document.getElementById(`goal-${goalId}`);
  
  goalElement.classList.add('edit-mode');
  goalElement.innerHTML = `
    <form onsubmit="saveGoalEdit(event, ${goalId})" class="edit-goal-form">
      <div class="form-group">
        <label>Goal Name</label>
        <input type="text" id="editGoalName-${goalId}" value="${goal.name}" required>
      </div>
      
      <div class="form-group">
        <label>Target Frequency</label>
        <input type="text" id="editGoalFrequency-${goalId}" value="${goal.target_frequency}" required>
      </div>
      
      <div class="edit-actions">
        <button type="submit">Save</button>
        <button type="button" class="btn-secondary" onclick="cancelGoalEdit(${goalId})">Cancel</button>
      </div>
    </form>
  `;
}

// Save goal edit
async function saveGoalEdit(event, goalId) {
  event.preventDefault();
  
  const name = document.getElementById(`editGoalName-${goalId}`).value;
  const targetFrequency = document.getElementById(`editGoalFrequency-${goalId}`).value;
  
  try {
    const response = await fetch(`/api/goals/${goalId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name,
        target_frequency: targetFrequency
      })
    });
    
    if (response.ok) {
      await loadGoals();
      loadManageGoals();
    } else {
      const error = await response.json();
      alert('Error: ' + (error.error || 'Failed to update goal'));
    }
  } catch (error) {
    alert('Error updating goal: ' + error.message);
  }
}

// Cancel goal edit
function cancelGoalEdit(goalId) {
  loadManageGoals();
}

// Delete goal
async function deleteGoal(goalId) {
  const goal = goals.find(g => g.id === goalId);
  
  if (!confirm(`Are you sure you want to delete "${goal.name}"? This will also delete all entries associated with this goal.`)) {
    return;
  }
  
  try {
    const response = await fetch(`/api/goals/${goalId}`, {
      method: 'DELETE'
    });
    
    if (response.ok) {
      await loadGoals();
      loadManageGoals();
    } else {
      const error = await response.json();
      alert('Error: ' + (error.error || 'Failed to delete goal'));
    }
  } catch (error) {
    alert('Error deleting goal: ' + error.message);
  }
}