const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const Photo = require('../models/Photo');
const upload = require('../middleware/upload');

// Get all photos
router.get('/', async (req, res) => {
    try {
        const photos = await Photo.getAll();
        res.json(photos);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get weight history
router.get('/weight-history', async (req, res) => {
    try {
        const history = await Photo.getWeightHistory();
        res.json(history);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Upload new photo
router.post('/', upload.single('photo'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const { week_start_date, weight_lbs, notes } = req.body;
        const file_path = '/uploads/' + req.file.filename;

        const weight = weight_lbs ? parseFloat(weight_lbs) : null;

        const result = await Photo.create(week_start_date, file_path, weight, notes);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update photo details
router.put('/:id', async (req, res) => {
    try {
        const { week_start_date, weight_lbs, notes } = req.body;
        const weight = weight_lbs ? parseFloat(weight_lbs) : null;

        const result = await Photo.update(req.params.id, week_start_date, weight, notes);
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete photo
router.delete('/:id', async (req, res) => {
    try {
        const photo = await Photo.getById(req.params.id);

        if (!photo) {
            return res.status(404).json({ error: 'Photo not found' });
        }

        await Photo.delete(req.params.id);

        // Delete the actual file
        const filePath = path.join(__dirname, '../../public', photo.file_path);
        fs.unlink(filePath, (err) => {
            if (err) console.error('Error deleting file:', err);
        });

        res.json({ message: 'Photo deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;