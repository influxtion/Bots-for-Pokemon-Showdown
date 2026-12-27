const launch = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Teams } = require('@pkmn/sim');
(async () => {
  const { context, page } = await launch();
  try {
    page.setDefaultTimeout(15000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('https://play.pokemonshowdown.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    const b = page.locator('#sb-challenge');
    await b.waitFor();
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/entry.png' });
    const sample = Teams.pack(Teams.import(fs.readFileSync('extension/sample.txt', 'utf8')));
    await page.evaluate(
      (sample) => localStorage.setItem('showdown_teams', 'gen9ou]Test roster|' + sample),
      sample,
    );
    const pages = context.pages().length;
    await b.click();
    await page.waitForSelector('#sb-bots .cur');
    const tab = await page.locator('#sb-practice').elementHandle().then(el => el.contentFrame());
    await tab.waitForSelector('html.nativeBar');
    assert.equal(context.pages().length, pages);
    await tab.click('a[href$="/teambuilder"]');
    await page.waitForSelector('#sb-practice', { state: 'hidden' });
    await page.waitForSelector('#header a.roomtab[href="/teambuilder"].cur');
    await page.click('#sb-bots a');
    await tab.waitForSelector('#lobby');
    await tab.click('[data-format=gen9ou]');
    await tab
      .locator('#playerTeam option[value="0"]')
      .waitFor({ state: 'attached', timeout: 10000 })
      .catch(async () => {
        throw Error(await tab.innerText('#error'));
      });
    await tab.selectOption('#playerTeam', '0');
    await tab.waitForFunction(() => document.getElementById('player').value.includes('Great Tusk'));
    await tab.selectOption('#botTeam', 'paste');
    await tab.fill('#bot', 'Not a valid team');
    await tab.click('#start');
    await tab.waitForSelector('#error');
    assert.match(await tab.innerText('#error'), /Bot team/);
    await tab.click('[data-format=gen9randombattle]');
    const name = process.env.CLOUD_ROOM ? 'Red' : 'Barry';
    await tab.click('[aria-label="Play against ' + name + '"]');
    await tab.waitForSelector('#loading', { state: 'hidden', timeout: 45000 });
    if (await tab.isVisible('#error')) throw Error(await tab.innerText('#error'));
    const moves = tab.frameLocator('#stage iframe').locator('button[name=chooseMove]:enabled');
    await moves.first().waitFor();
    await page.waitForSelector('#sb-match .cur');
    const game = tab.frameLocator('#stage iframe');
    const chat = game.getByRole('textbox', { name: 'Private battle chat and commands' });
    await chat.fill('/dt Great Tusk');
    await chat.press('Enter');
    assert.match(await game.locator('.practice-chat').last().innerText(), /Ground\/Fighting/);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/battle-chat.png' });
    const battle = tab.childFrames()[0];
    await page.click('#header .roomtab[href="/"]');
    await page.waitForSelector('#sb-practice', { state: 'hidden' });
    await page.click('#sb-match a');
    await moves.first().waitFor();
    assert.equal(tab.childFrames()[0], battle);
    await page.click('#sb-bots a');
    await tab.waitForSelector('#return');
    await page.click('#sb-match a');
    await tab.click('#speed');
    await moves.first().click();
    await tab.waitForFunction(() => {
      const room = document.querySelector('iframe').contentWindow.app.curRoom;
      return room.battle.turn > 1 || room.request?.forceSwitch;
    }, null, { timeout: 35000 });
    await page.click('#sb-match .closebutton');
    await tab.click('#stay');
    await page.click('#sb-match .closebutton');
    await tab.click('#forfeit');
    await tab.waitForSelector('#start');
    await page.waitForSelector('#sb-match', {state: 'detached'});
    assert.equal(context.pages().length, pages);
    assert.equal(await page.locator('#sb-practice').count(), 1);
    await page.setViewportSize({ width: 390, height: 800 });
    await tab.waitForSelector('#home');
    await tab.click('#home');
    await page.waitForSelector('#sb-practice', {state: 'hidden'});
    console.log('Same-tab ' + name + ' battle, navigation, forfeit, narrow layout and team import passed.');
  } finally {
    await context.close();
  }
})();
