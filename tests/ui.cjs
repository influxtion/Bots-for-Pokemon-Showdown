const launch = require('./browser.cjs');
const assert = require('node:assert/strict');
(async () => {
  const { page, url, context, waitForTurnTwo } = await launch();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(8500);
  const view = async (name, width, height) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(() =>
      Promise.all([...document.images].filter((i) => i.src).map((i) => i.decode().catch(() => {}))),
    );
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      name + ' overflow',
    );
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png', fullPage: true });
  };
  try {
    await page.goto(url + '/practice.html');
    await page.waitForSelector('#cloud:enabled', { timeout: 15000 });
    assert.equal(await page.locator('[data-bot]').count(), 6);
    await view('trainer-room', 1360, 850);
    await page.locator('summary').first().click();
    assert.equal(await page.locator('details[open]').count(), 2);
    await page.locator('summary').first().click();
    await page.click('[data-bot=foulplay-casual]');
    assert.equal(await page.innerText('#name'), 'Blue');
    await view('compact', 1024, 768);
    await page.selectOption('#format', 'gen9ou');
    assert.equal(await page.locator('[data-bot]').count(), 4);
    await page.click('[data-bot=metamon]');
    await page.selectOption('#playerTeam', 'sample');
    await page.selectOption('#botTeam', 'sample');
    await page.waitForSelector('#start:enabled');
    assert.equal(await page.locator('.teamPreview .icons i').count(), 12);
    await view('teampicker', 1360, 850);
    await page.locator('.teamPreview').first().click();
    assert.equal(await page.isVisible('#player'), true);
    await page.click('#options');
    await page.selectOption('#theme', 'dark');
    await page.selectOption('#background', 'charizards');
    await page.click('#settings button');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await view('darkroom', 1280, 760);
    await view('narrow', 390, 844);
    await page.click('[data-format=gen9anythinggoes]');
    assert.equal(await page.locator('[data-bot]').count(), 3);
    await page.click('[data-format=gen9randombattle]');
    await page.setViewportSize({ width: 1360, height: 850 });
    await page.click('[aria-label="Play against Barry"]');
    await page.waitForSelector('#loading', { state: 'hidden' });
    await page.click('#speed');
    const frame = page.frameLocator('iframe');
    await frame.locator('[name=chooseMove]').first().waitFor();
    await page.click('#botsTab');
    await page.waitForSelector('#return');
    await page.click('#return');
    assert.equal(await frame.locator('html').evaluate((e) => e.classList.contains('dark')), true);
    await page.click('#options');
    await page.selectOption('#theme', 'light');
    await page.click('#settings button');
    assert.equal(await frame.locator('html').evaluate((e) => e.classList.contains('dark')), false);
    await frame.locator('[name=chooseMove]').first().click();
    await waitForTurnTwo();
    assert.equal(await page.locator('.tools').getByText('Forfeit').count(), 0);
    await page.getByRole('button', { name: 'Close battle' }).click();
    await page.click('#forfeit');
    await page.waitForSelector('#lobby');
    assert.equal(await page.isVisible('#battleTab'), false);
    await page.click('#help');
    await page.click('#guide button');
    assert.deepEqual(errors, []);
    console.log(
      'Roster, format switch, sizing, display preferences, Play, battle tabs, theme switch, turn 2, forfeit and help passed.',
    );
  } finally {
    await context.close();
  }
})();
