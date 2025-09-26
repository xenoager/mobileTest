const path = require('path');
const fs = require('fs-extra');
const dayjs = require('dayjs');
const { remote } = require('webdriverio');
const { startAppium } = require('./appiumServer');
const { finalizeRun, saveStep, saveScreen, saveIssue } = require('./db');
const { ExploratoryCrawler } = require('../crawler/crawler');

async function pickPort(tryPort) {
  // naive: try 4723 then 4725
  return tryPort === 4723 ? 4723 : 4725;
}

async function startExploratoryRun(runId, opts) {
  const outDir = path.join(process.cwd(), 'reports', `run_${runId}`);
  await fs.ensureDir(outDir);

  const appiumPort = await pickPort(4723);
  const appiumLog = path.join(outDir, 'appium.log');
  const appium = await startAppium({ port: appiumPort, logFile: appiumLog }).catch(async (e) => {
    // fallback to 4725
    const fallback = await startAppium({ port: 4725, logFile: appiumLog });
    return fallback;
  });

  const host = '127.0.0.1';
  const pathBase = '/';

  const platform = opts.platform;
  const caps = {
    platformName: platform,
    'appium:deviceName': opts.deviceName || (platform === 'Android' ? (process.env.ANDROID_DEVICE_NAME || 'Android Emulator') : (process.env.IOS_DEVICE_NAME || 'iPhone')),
    'appium:udid': opts.udid || (platform === 'Android' ? process.env.ANDROID_UDID : process.env.IOS_UDID),
    'appium:app': opts.appPath,
    'appium:newCommandTimeout': 240
  };
  if (platform === 'Android') {
    caps['appium:automationName'] = 'UiAutomator2';
    caps['appium:autoGrantPermissions'] = true;
    caps['appium:appWaitActivity'] = '*';
  } else {
    caps['appium:automationName'] = 'XCUITest';
    if (process.env.IOS_PLATFORM_VERSION) caps['appium:platformVersion'] = process.env.IOS_PLATFORM_VERSION;
  }

  let driver;
  try {
    driver = await remote({ hostname: host, port: appium.port, path: pathBase, capabilities: caps, logLevel: 'info' });

    const crawler = new ExploratoryCrawler({
      runId,
      outDir,
      platformName: platform,
      maxActions: Number(opts.maxActions || process.env.MAX_ACTIONS || 120),
      maxDepth: Number(opts.maxDepth || process.env.MAX_DEPTH || 40),
      perScreenScrolls: Number(opts.perScreenScrolls || process.env.PER_SCREEN_SCROLLS || 2),
      driver
    });

    const summary = await crawler.run({ saveStep, saveScreen, saveIssue });
    await finalizeRun(runId, summary);
  } catch (e) {
    console.error('[runService] error during run', e);
    await finalizeRun(runId, {
      screensVisited: 0,
      actions: 0,
      crashes: 0,
      coverage: 0,
      status: 'error',
      notes: e.message
    });
  } finally {
    if (driver) {
      try { await driver.deleteSession(); } catch {}
    }
    if (appium && appium.stop) {
      try { await appium.stop(); } catch {}
    }
  }
}

module.exports = { startExploratoryRun };
