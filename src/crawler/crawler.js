const crypto = require('crypto');
const fs = require('fs-extra');
const path = require('path');
const dayjs = require('dayjs');
const { extractClickableAndroid, extractClickableIOS } = require('./xml');

const DANGEROUS_PATTERNS = [
  /삭제|제거|탈퇴|초기화|지우기|구매|결제|환불|구독|로그아웃|회원탈퇴|카드|주문/i,
  /delete|remove|unsubscribe|purchase|buy|pay|refund|logout|sign ?out|erase|factory reset/i
];

function hash(str) {
  return crypto.createHash('md5').update(str || '').digest('hex');
}

async function safeScreenshot(driver, dir, nameBase) {
  await fs.ensureDir(dir);
  const file = path.join(dir, `${nameBase}.png`);
  await driver.saveScreenshot(file);
  return file;
}

async function getPageInfo(driver) {
  const xml = await driver.getPageSource();
  const screenHash = hash(xml);
  return { xml, screenHash };
}

function filterSafe(elements) {
  return elements.filter(e => {
    const text = `${e.text || e.label || e.name || ''} ${e.contentDesc || ''}`.trim();
    return !DANGEROUS_PATTERNS.some(re => re.test(text));
  });
}

async function clickAt(driver, platformName, x, y) {
  if (platformName === 'Android') {
    await driver.execute('mobile: clickGesture', { x, y });
  } else {
    await driver.execute('mobile: tap', { x, y });
  }
}

async function scrollDown(driver, platformName) {
  const { width, height } = await driver.getWindowSize();
  if (platformName === 'Android') {
    await driver.execute('mobile: scrollGesture', {
      left: Math.round(width * 0.05),
      top: Math.round(height * 0.2),
      width: Math.round(width * 0.9),
      height: Math.round(height * 0.6),
      direction: 'down',
      percent: 0.9
    });
  } else {
    await driver.execute('mobile: swipe', { direction: 'up' });
  }
}

async function maybeHandlePermissionPopup(driver, platformName) {
  try {
    if (platformName === 'Android') {
      const allow = await driver.$$("//*[@text='허용' or @text='Allow' or @text='WHILE USING THE APP' or @text='Allow only while using the app']");
      if (allow.length) await allow[0].click();
    } else {
      const allow = await driver.$("//XCUIElementTypeButton[@name='허용' or @name='Allow' or @name='Allow While Using App']");
      if (await allow.isExisting()) await allow.click();
    }
  } catch {}
}

class ExploratoryCrawler {
  constructor({ runId, outDir, platformName, maxActions = 200, maxDepth = 30, perScreenScrolls = 2, driver }) {
    this.runId = runId;
    this.outDir = outDir;
    this.platformName = platformName;
    this.maxActions = maxActions;
    this.maxDepth = maxDepth;
    this.perScreenScrolls = perScreenScrolls;
    this.visited = new Set();
    this.actions = 0;
    this.crashes = 0;
    this.uniqueScreens = new Set();
    this.driver = driver;
  }

  async collectClickable() {
    const xml = await this.driver.getPageSource();
    const list = this.platformName === 'Android'
      ? extractClickableAndroid(xml)
      : extractClickableIOS(xml);
    return filterSafe(list);
  }

  async waitUIChange(prevXml, timeoutMs = 5000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const cur = await this.driver.getPageSource();
      if (cur !== prevXml) return true;
      await this.driver.pause(250);
    }
    return false;
  }

  async stepClick(el, screenHash) {
    const beforeXml = await this.driver.getPageSource();
    const t0 = Date.now();

    await clickAt(this.driver, this.platformName, el.rect.cx, el.rect.cy);

    const changed = await this.waitUIChange(beforeXml, 5000);
    const durationMs = Date.now() - t0;
    const screenshot = await safeScreenshot(this.driver, path.join(this.outDir, 'screens'), `${dayjs().format('HHmmss_SSS')}`);

    return {
      screenHash,
      type: 'tap',
      selector: el.resId || el.contentDesc || el.className || el.type || '',
      text: (el.text || el.label || el.name || '').slice(0, 200),
      durationMs,
      result: changed ? 'ok' : 'nochange',
      screenshot
    };
  }

  async detectCrash() {
    if (this.platformName !== 'Android') return null;
    const { execSync } = require('child_process');
    try {
      const out = execSync('adb logcat -d -t 200', { encoding: 'utf8' });
      const m = out.match(/FATAL EXCEPTION|ANR in/i);
      if (m) return out.slice(Math.max(0, out.lastIndexOf('\n', m.index - 2000)), m.index + 2000);
    } catch {}
    return null;
  }

  async run(db) {
    let depth = 0;

    while (this.actions < this.maxActions && depth < this.maxDepth) {
      await maybeHandlePermissionPopup(this.driver, this.platformName);

      const { xml, screenHash } = await getPageInfo(this.driver);
      this.uniqueScreens.add(screenHash);

      if (!this.visited.has(screenHash)) {
        this.visited.add(screenHash);
        await db.saveScreen(this.runId, { xml });
      }

      let clickables = await this.collectClickable();
      if (!clickables.length) {
        await scrollDown(this.driver, this.platformName);
        clickables = await this.collectClickable();
      }

      let scrolled = 0;
      for (const el of clickables) {
        if (this.actions >= this.maxActions) break;

        const step = await this.stepClick(el, screenHash);
        this.actions += 1;
        await db.saveStep(this.runId, step);

        const crash = await this.detectCrash();
        if (crash) {
          this.crashes += 1;
          await db.saveIssue(this.runId, {
            severity: 'high',
            title: 'App Crash/ANR Detected',
            description: 'Detected by logcat pattern',
            logcat: crash
          });
        }

        try { await this.driver.back(); } catch {}
        await this.driver.pause(300);
      }

      while (scrolled < this.perScreenScrolls) {
        await scrollDown(this.driver, this.platformName);
        scrolled++;
        const more = await this.collectClickable();
        if (more.length) break;
      }

      depth++;
    }

    const coverage = Math.min(100, Math.round((this.actions / (this.actions + 10)) * 100));
    return {
      screensVisited: this.uniqueScreens.size,
      actions: this.actions,
      crashes: this.crashes,
      coverage,
      status: 'done',
      notes: `Visited ${this.uniqueScreens.size} screens`
    };
  }
}

module.exports = { ExploratoryCrawler };
