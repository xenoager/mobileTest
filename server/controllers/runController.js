const path = require('path');
const fs = require('fs-extra');
const dayjs = require('dayjs');
const { createRun, finalizeRun, fetchRuns, fetchRunDetail } = require('../../src/lib/db');
const { startExploratoryRun } = require('../../src/lib/runService');

async function listRuns(req, res, next) {
  try {
    const rows = await fetchRuns();
    res.render('runs/index', { runs: rows });
  } catch (e) { next(e); }
}

async function getRun(req, res, next) {
  try {
    const id = Number(req.params.id);
    const data = await fetchRunDetail(id);
    if (!data.run) return res.status(404).send('Run not found');
    res.render('runs/show', data);
  } catch (e) { next(e); }
}

async function createRunAndStart(payload) {
  const platform = payload.platform;
  const device = payload.deviceName || payload.udid || 'Device';
  const runId = await createRun({ platform, appVersion: '', device });

  // fire-and-forget (background) but within same server process
  (async () => {
    try {
      await startExploratoryRun(runId, payload);
    } catch (e) {
      console.error('[runController] run error', e);
      await finalizeRun(runId, {
        screensVisited: 0, actions: 0, crashes: 0, coverage: 0,
        status: 'error', notes: e.message
      });
    }
  })();

  return runId;
}

module.exports = { listRuns, getRun, createRunAndStart };
