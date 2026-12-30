const assert = require('node:assert/strict');
const launch = require('./browser.cjs');
(async () => {
  const { page, context, url } = await launch();
  page.setDefaultTimeout(8000);
  // Read the draft without contacting GitHub.
  await context.route('https://github.com/**', route => route.fulfill({ body: 'ok' }));
  const draft = async link => {
    const [tab] = await Promise.all([context.waitForEvent('page'), link.click()]);
    await tab.waitForURL('https://github.com/**');
    const target = new URL(tab.url());
    await tab.close();
    assert.equal(target.pathname, '/influxtion/Bots-for-Pokemon-Showdown/issues/new');
    return target.searchParams.get('body');
  };
  try {
    await page.goto(url + '/practice.html');
    const lobby = page.locator('#lobby .report');
    let body = await draft(lobby);
    assert.match(body, /Extension: \d/);
    assert.match(body, /Chrome: \d/);
    assert.match(body, /Format: Random Battle\nOpponent: Red\n/);
    assert.doesNotMatch(body, /Turn:|Last error:/);

    // A rejected team is reported without quoting it.
    await page.selectOption('#format', 'gen9ou');
    for (const slot of ['player', 'bot']) {
      await page.selectOption('#' + slot + 'Team', 'paste');
      await page.fill('#' + slot, 'SecretNick (Garchomp)\nAbility: Levitate\n- Splash');
    }
    await page.click('#start');
    await page.waitForSelector('#error:not([hidden])');
    assert.match(await page.innerText('#error'), /SecretNick/);
    body = await draft(lobby);
    assert.match(body, /Format: OU\n/);
    assert.match(body, /Last error: Team check failed/);
    assert.doesNotMatch(body, /SecretNick|Garchomp/);

    // Server errors can quote the bot's team, so only their status is reported.
    const sessions = 'https://35-209-23-208.sslip.io/v1/sessions';
    await page.route(sessions, route => route.fulfill({
      status: 400,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { error: { message: 'SecretNick cannot learn Splash.' } },
    }));
    await page.selectOption('#format', 'gen9randombattle');
    await page.click('[aria-label="Play against Red"]');
    await page.waitForFunction(() => document.querySelector('#error').textContent.includes('SecretNick'));
    body = await draft(lobby);
    assert.match(body, /Opponent: Red\nLast error: Cloud server error, HTTP 400\n/);
    assert.doesNotMatch(body, /SecretNick|Splash/);
    await page.unroute(sessions);

    // In a battle, from the toolbar and from chat.
    await page.selectOption('#format', 'gen9randombattle');
    await page.click('[aria-label="Play against Barry"]');
    await page.waitForSelector('#loading', { state: 'hidden' });
    const battle = page.frameLocator('#stage iframe');
    await battle.locator('[name=chooseMove]').first().waitFor();
    body = await draft(page.locator('.tools .report'));
    assert.match(body, /Opponent: Barry\nTurn: 1\n/);
    assert.doesNotMatch(body, /Last error:/);
    const input = battle.locator('.battle-log-add textarea:not([aria-hidden])');
    await input.fill('/bug');
    await input.press('Enter');
    assert.match(await draft(battle.locator('.practice-chat a')), /Opponent: Barry\nTurn: 1\n/);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/report-battle.png' });

    // A crash ends the battle. The report still says where it happened.
    await page.evaluate(() => {
      const client = document.querySelector('#stage iframe').contentWindow;
      client.receiveFrame = null;
      client.app.rooms[Object.keys(client.app.rooms).find(id => id.startsWith('battle-'))].receive = null;
    });
    await battle.locator('[name=chooseMove]').first().click();
    await page.waitForSelector('#error:not([hidden])');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/report-lobby.png' });
    body = await draft(lobby);
    assert.match(body, /Opponent: Barry\nTurn: \d+\nLast error: TypeError: /);
    console.log('Bug report drafts from the lobby, battle, chat and a crash passed. Team details stay out.');
  } finally {
    await context.close();
  }
})();
