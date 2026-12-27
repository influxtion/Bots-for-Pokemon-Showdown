const assert = require('node:assert/strict');
const launch = require('./browser.cjs');
(async () => {
  const { page, url, context } = await launch();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let deleted = 0;
  try {
    await page.route('https://35-209-23-208.sslip.io/v1/**', (route) => {
      const req = route.request();
      if (req.method() === 'DELETE') {
        deleted++;
        return route.fulfill({ status: 204 });
      }
      if (req.url().endsWith('/info'))
        return route.fulfill({
          json: {
            bots: [{ id: 'foulplay', formats: ['gen9randombattle'], available: true }],
            capacity: { active: 8, max: 8 },
          },
        });
      return route.fulfill({
        status: 202,
        json: { ticket: 'f'.repeat(64), queued: true, position: 1, waiting: 3 },
      });
    });
    await page.goto(url + '/practice.html');
    await page.click('#start');
    await page.getByText(/Position 1 of 3/).waitFor();
    await page.click('#cancel');
    await page.waitForSelector('#cloud:enabled');
    assert.equal(deleted, 1);
    await page.click('[data-bot=random]');
    await page.click('#start');
    const frame = page.frameLocator('iframe');
    await page.waitForSelector('#loading', { state: 'hidden' });
    await page.click('#closeBattle');
    assert.ok(await page.isChecked('#closeAfter'));
    await page.click('#stay');
    assert.ok(await page.isVisible('#arena'));
    await page.click('#closeBattle');
    await page.uncheck('#closeAfter');
    await page.click('#forfeit');
    await page.click('#again');
    await page.waitForSelector('#loading', { state: 'hidden' });
    await page.click('#speed');
    await frame.locator('button[name=chooseMove]').first().waitFor();
    assert.equal(await page.innerText('#status'), 'Your turn');
    await page.click('#botsTab');
    await page.click('#closeBattle');
    await page.keyboard.press('Escape');
    assert.ok(await page.isVisible('#return'));
    await page.click('#closeBattle');
    assert.ok(await page.isChecked('#closeAfter'));
    await page.click('#forfeit');
    assert.equal(await page.locator('iframe').count(), 0);
    assert.equal(await page.isVisible('#closeBattle'), false);
    assert.ok(await page.isVisible('#start'));
    await page.click('[aria-label="Play against Brock"]');
    await page.click('#closeBattle');
    await page.uncheck('#closeAfter');
    await page.click('#forfeit');
    await page.waitForSelector('#again');
    await page.click('#botsTab');
    assert.equal(await page.isVisible('#resume'), false);
    assert.equal(await page.locator('iframe').count(), 0);
    await page.click('[data-bot=greedy]');
    assert.equal(await page.innerText('#name'), 'Barry');
    await page.click('[data-format=gen9ou]');
    await page.click('#start');
    await page.waitForSelector('#error');
    assert.match(await page.innerText('#error'), /Your team/);
    assert.deepEqual(errors, []);
    console.log('Mock queue cancellation, local forfeit, rematch, return and missing team checks passed.');
  } finally {
    await context.close();
  }
})();
