let selectedGoalId = null;
let goals = [];
let allEntries = [];
let currentFilter = 'all';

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

    const tabs = ['log', 'progress', 'photos', 'history'];
    const index = tabs.indexOf(tab);

    document.querySelector(`.tab:nth-child(${index + 1})`).classList.add('active');
    document.getElementById(`${tab}Tab`).classList.add('active');

    if (tab === 'progress') loadProgress();
    if (tab === 'photos') loadPhotos();
    if (tab === 'history') loadAllEntries();
}

// Load goals
async function loadGoals() {
    try {
        const response = await fetch('/api/goals');
        goals = await response.json();

        const goalList = document.getElementById('goalList');

        if (goals.length === 0) {
            goalList.innerHTML = '<p>No goals yet.</p>';
        } else {
            goalList.innerHTML = goals.map(goal => `
                <div class="goal-item" onclick="selectGoal(${goal.id})">
                    <div class="goal-name">${goal.name}</div>
                    <div class="goal-target">Target: ${goal.target_frequency}</div>
                </div>
            `).join('');

            // Create filter buttons for history tab
            const filterDiv = document.getElementById('filterButtons');
            const filterButtons = goals.map(goal => 
                `<button class="filter-btn" data-goal-id="${goal.id}" onclick="filterEntries(${goal.id}, event)">${goal.name}</button>`
            ).join('');
            filterDiv.innerHTML = `
                <button class="filter-btn" data-goal-id="all" onclick="filterEntries('all', event)">All</button>
                ${filterButtons}
            `;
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

                return `
                    <div class="summary-item">
                        <div class="summary-goal">${item.name}</div>
                        <div class="summary-count">${item.count}x this week${durationText}</div>
                        <div class="summary-target">Target: ${item.target_frequency}</div>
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