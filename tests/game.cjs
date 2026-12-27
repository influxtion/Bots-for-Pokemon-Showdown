const launch = require('./browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const { context, page, url, waitForTurnTwo } = await launch();
  const errors = [];
  page.on('requestfailed', (r) => {
    if (r.url().startsWith('chrome-extension:')) console.log('Missing file', new URL(r.url()).pathname);
  });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 100));
  });
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png', fullPage: true });
  };
  const all = process.argv.slice(2);
  page.setDefaultTimeout(12000);
  try {
    await page.goto(url + '/practice.html');
    await page.waitForSelector('#cloud:enabled');
    await shot('lobby');
    for (const input of all.length ? all : ['heuristic', 'greedy', 'random']) {
      const [id, format = 'gen9randombattle'] = input.split(':');
      await page.click('[data-format=' + format + ']');
      await page.click('[data-bot="' + id + '"]');
      if (format !== 'gen9randombattle') {
        await page.selectOption('#playerTeam', 'sample');
        await page.selectOption('#botTeam', 'sample');
        await page.waitForFunction(() => document.querySelector('#bot').value.length > 0);
        await shot('teams');
      }
      await page.click('#start');
      const waitFor = async (predicate, timeout = 20000) => {
        await page.waitForFunction(predicate, null, { timeout });
        if (await page.isVisible('#error')) throw Error(await page.innerText('#error'));
      };
      await waitFor(
        () =>
          !document.getElementById('error').hidden ||
          (!document.querySelector('dialog[open]') && !document.getElementById('arena').hidden),
        65000,
      );
      if ((await page.getAttribute('#speed', 'aria-pressed')) === 'false') await page.click('#speed');
      const frame = page.frameLocator('iframe');
      if (format !== 'gen9randombattle') await frame.locator('[name=chooseTeamPreview]').first().click();
      const move = frame.locator('[name=chooseMove]:enabled');
      await move.first().waitFor();
      await shot('battle');
      const tera = frame.locator('[name=terastallize]');
      if (await tera.count()) await tera.check();
      await move.first().click();
      await waitForTurnTwo();
      console.log(id, format, 'turn 2');
      const switchIn = frame.locator('[name=chooseSwitch]:enabled:not(.disabled)');
      if (await switchIn.count()) {
        await switchIn.first().click();
        await page.waitForTimeout(450);
      }
      if (process.env.FULL) {
        for (let i = 0; i < 180; i++) {
          await waitFor(
            () =>
              !document.getElementById('error').hidden ||
              !document.getElementById('again').hidden ||
              document.getElementById('status').textContent === 'Your turn',
          );
          if (await page.isVisible('#again')) break;
          const decision = frame
            .locator('[name=chooseMove]:enabled:not(.disabled),[name=chooseSwitch]:enabled:not(.disabled)')
            .first();
          await decision.click();
          await page.waitForTimeout(75);
        }
      } else {
        await page.click('#closeBattle');
        await page.uncheck('#closeAfter');
        await page.click('#forfeit');
      }
      await page.waitForSelector('#again');
      console.log(id, await page.innerText('#status'));
      await page.click('#closeBattle');
      assert.deepEqual(await page.evaluate(() => chrome.declarativeNetRequest.getSessionRules()), []);
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(
      'Errors',
      errors,
      await page
        .locator('body')
        .innerText()
        .then((x) => x.slice(-400)),
    );
    await shot('issue');
    throw e;
  } finally {
    await context.close();
  }
})();
