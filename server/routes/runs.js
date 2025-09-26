const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { listRuns, getRun, createRunAndStart } = require('../controllers/runController');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(process.cwd(), 'uploads')),
  filename: (req, file, cb) => {
    const ts = Date.now();
    const ext = path.extname(file.originalname);
    cb(null, `${ts}_${file.fieldname}${ext || ''}`);
  }
});
const upload = multer({ storage });

router.get('/', listRuns);
router.get('/new', (req, res) => res.render('runs/new'));

router.post('/', upload.single('appFile'), async (req, res, next) => {
  try {
    const payload = {
      platform: req.body.platform,
      deviceName: req.body.deviceName || '',
      udid: req.body.udid || '',
      appPath: req.file ? req.file.path : (req.body.appPath || ''),
      maxActions: parseInt(req.body.maxActions || process.env.MAX_ACTIONS || '120', 10),
      maxDepth: parseInt(req.body.maxDepth || process.env.MAX_DEPTH || '40', 10),
      perScreenScrolls: parseInt(req.body.perScreenScrolls || process.env.PER_SCREEN_SCROLLS || '2', 10)
    };
    const runId = await createRunAndStart(payload);
    res.redirect(`/runs/${runId}`);
  } catch (e) {
    next(e);
  }
});

router.get('/:id', getRun);

module.exports = router;
