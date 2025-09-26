require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs-extra');
const runsRouter = require('./routes/runs');
const { init: initDb } = require('../src/lib/db');

const app = express();
const PORT = process.env.PORT || 3000;

// view engine
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// static assets
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use('/reports', express.static(path.join(process.cwd(), 'reports')));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// body parsers
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// simple locals
app.use((req, res, next) => {
  res.locals.now = new Date();
  next();
});

app.get('/', (req, res) => res.redirect('/runs'));
app.use('/runs', runsRouter);

// start
initDb().then(async () => {
  await fs.ensureDir(path.join(process.cwd(), 'uploads'));
  await fs.ensureDir(path.join(process.cwd(), 'reports'));
  app.listen(PORT, () => console.log(`[server] listening on http://localhost:${PORT}`));
}).catch(err => {
  console.error('[server] DB init failed:', err);
  process.exit(1);
});
