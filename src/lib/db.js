const mysql = require('mysql2/promise');

let pool;

async function init() {
  pool = await mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
    user: process.env.DB_USER || 'tester',
    password: process.env.DB_PASSWORD || 'testerpw',
    database: process.env.DB_NAME || 'app_test',
    connectionLimit: 5,
    dateStrings: false
  });
  return pool;
}

async function createRun({ platform, appVersion, device }) {
  const [r] = await pool.execute(
    `INSERT INTO runs(platform, app_version, device, started_at, status)
     VALUES(?,?,?,?, 'running')`,
    [platform, appVersion || '', device || '', new Date()]
  );
  return r.insertId;
}

async function finalizeRun(runId, summary) {
  await pool.execute(
    `UPDATE runs SET ended_at=?, status=?, screens_visited=?, actions=?, crashes=?, coverage_score=?, notes=?
     WHERE id=?`,
    [new Date(), summary.status, summary.screensVisited, summary.actions, summary.crashes, summary.coverage, summary.notes || '', runId]
  );
}

async function saveStep(runId, step) {
  const [r] = await pool.execute(
    `INSERT INTO steps(run_id, ts, screen_hash, action_type, element_selector, element_text,
                       duration_ms, result, screenshot_path, error)
     VALUES(?,?,?,?,?,?,?,?,?,?)`,
    [runId, new Date(), step.screenHash, step.type, step.selector, step.text || '',
     step.durationMs, step.result, step.screenshot || '', step.error || '']
  );
  return r.insertId;
}

async function saveScreen(hash, payload) {
  await pool.execute(
    `INSERT IGNORE INTO screens(hash, title, xml_snapshot, screenshot_path)
     VALUES(?,?,?,?)`,
    [hash, payload.title || '', payload.xml || '', payload.screenshot || '']
  );
}

async function saveIssue(runId, issue) {
  await pool.execute(
    `INSERT INTO issues(run_id, severity, title, description, logcat_snippet, screenshot_path)
     VALUES(?,?,?,?,?,?)`,
    [runId, issue.severity || 'medium', issue.title || '', issue.description || '', issue.logcat || '', issue.screenshot || '']
  );
}

async function fetchRuns() {
  const [rows] = await pool.query(`SELECT * FROM runs ORDER BY id DESC LIMIT 200`);
  // convert DATETIME strings to Date objects for EJS formatting
  rows.forEach(r => {
    if (typeof r.started_at === 'string') r.started_at = new Date(r.started_at);
    if (typeof r.ended_at === 'string' && r.ended_at) r.ended_at = new Date(r.ended_at);
  });
  return rows;
}

async function fetchRunDetail(id) {
  const [[run]] = await pool.query(`SELECT * FROM runs WHERE id=?`, [id]);
  const [steps] = await pool.query(`SELECT * FROM steps WHERE run_id=? ORDER BY id ASC`, [id]);
  const [issues] = await pool.query(`SELECT * FROM issues WHERE run_id=? ORDER BY id ASC`, [id]);

  [run].filter(Boolean).forEach(r => {
    if (typeof r.started_at === 'string') r.started_at = new Date(r.started_at);
    if (typeof r.ended_at === 'string' && r.ended_at) r.ended_at = new Date(r.ended_at);
  });
  steps.forEach(s => { if (typeof s.ts === 'string') s.ts = new Date(s.ts) });
  return { run, steps, issues };
}

module.exports = {
  init, createRun, finalizeRun, saveStep, saveScreen, saveIssue, fetchRuns, fetchRunDetail
};
