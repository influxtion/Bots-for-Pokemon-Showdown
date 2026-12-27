const { chromium } = require('playwright-core');
const path = require('node:path');
module.exports = async function launch() {
  const dir = path.resolve(process.env.EXTENSION_DIR || 'extension');
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    executablePath: process.env.CHROME_BIN || undefined,
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
    viewport: { width: 1360, height: 850 },
  });
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const page = context.pages()[0];
  const url = new URL(worker.url()).origin.replace(/^null$/, worker.url().split('/launch.js')[0]);
  // A pivot or a faint can force a replacement before the turn counter changes.
  async function waitForTurnTwo(timeout = 20000) {
    for (let i = 0; i < 6; i++) {
      const state = await page.waitForFunction(() => {
        if (!document.querySelector('#error').hidden) return 'error';
        const room = document.querySelector('iframe')?.contentWindow.app.curRoom;
        if (room?.battle.turn >= 2 || !document.querySelector('#again').hidden) return 'done';
        if (room?.request?.forceSwitch && !room.choice?.waiting) return 'switch';
      }, null, { timeout });
      const next = await state.jsonValue();
      if (next === 'error') throw Error(await page.innerText('#error'));
      if (next === 'done') return;
      await page.frameLocator('iframe').locator('[name=chooseSwitch]:enabled:not(.disabled)').first().click();
    }
    throw Error('Too many replacements before turn two.');
  }
  return { context, page, url, worker, waitForTurnTwo };
};
