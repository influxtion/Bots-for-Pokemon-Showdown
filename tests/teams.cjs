const launch = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Teams } = require('@pkmn/sim');

(async () => {
  const { context, page } = await launch();
  context.setDefaultTimeout(9000);
  const sample = Teams.pack(Teams.import(fs.readFileSync('extension/sample.txt', 'utf8')));
  const account = [
    { teamid: 11, format: 'gen9ou', name: 'OU balance' },
    { teamid: '22', format: 'gen9anythinggoes', name: 'AG offense' },
    { teamid: 33, format: 'gen8ou', name: 'Previous gen' },
    { teamid: 44, format: 'gen9ou-box', name: 'Box' },
  ];
  let signedIn = true;
  const requests = [];
  const errors = [];
  context.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  try {
    await context.route('https://play.pokemonshowdown.com/', route =>
      route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>Team fixture</title><div class="mainmenu"><div class="menugroup"><form class="battleform"></form></div></div>' }));
    await context.route('https://play.pokemonshowdown.com/~~showdown/action.php*', route => {
      const params = new URL(route.request().url()).searchParams;
      requests.push(params.toString());
      const data = !signedIn ? { actionerror: 'Not logged in' } :
        params.get('act') === 'getteams' ? { teams: account } :
        { team: sample.replace('Great Tusk||', 'Tank|greattusk|') };
      return route.fulfill({ body: ']' + JSON.stringify(data), contentType: 'text/plain' });
    });
    await page.goto('https://play.pokemonshowdown.com/');
    await page.evaluate(packed => localStorage.setItem('showdown_teams',
      'gen9ou]Folder/Local |' + packed + '\n' + 'gen8ou]Old|' + packed), sample);
    await page.click('#sb-challenge');
    const tab = await page.locator('#sb-practice').elementHandle().then(el => el.contentFrame());
    assert.equal(context.pages().length, 1);
    assert.deepEqual(requests, []);
    await tab.selectOption('#format', 'gen9ou');
    const player = tab.locator('#playerTeam');
    const bot = tab.locator('#botTeam');
    await player.locator('option[value="account-11"]').waitFor({state:'attached'});
    assert.deepEqual(requests, ['act=getteams']);
    assert.deepEqual(await player.locator('optgroup option').allTextContents(),
      ['OU balance', 'Folder/Local ', '[Anything Goes] AG offense']);
    await player.selectOption('account-11');
    await tab.waitForSelector('#start:enabled');
    assert.match(await tab.inputValue('#player'), /Tank/);
    assert.equal(requests.at(-1), 'act=getteam&teamid=11');
    await bot.selectOption('0');
    await tab.waitForSelector('#start:enabled');
    assert.match(await tab.inputValue('#bot'), /Great Tusk/);
    assert.equal(await tab.locator('.teamPreview .icons i').count(), 12);
    await tab.click('[data-format=gen9anythinggoes]');
    assert.equal(await player.inputValue(), 'account-11');
    assert.equal(await bot.inputValue(), '0');
    assert.equal(await bot.locator('optgroup option').first().textContent(), 'AG offense');
    await bot.selectOption('account-22');
    await tab.waitForSelector('#start:enabled');
    assert.equal(requests.at(-1), 'act=getteam&teamid=22');
    assert.match(await tab.inputValue('#bot'), /Tank/);
    signedIn = false;
    await player.selectOption('account-22');
    await tab.waitForSelector('#error');
    assert.equal(requests.at(-1), 'act=getteams');
    assert.equal(await tab.inputValue('#player'), '');
    await tab.click('#import');
    await tab.waitForSelector('#import:enabled');
    assert.equal(await player.locator('optgroup option').count(), 1);
    await player.selectOption('0');
    await tab.waitForSelector('#start:enabled');
    assert.match(await tab.inputValue('#player'), /Great Tusk/);
    const count = requests.length;
    await page.evaluate(() => localStorage.setItem('showdown_prefs', '{"nosyncteams":true}'));
    await tab.click('#import');
    await tab.waitForSelector('#import:enabled');
    assert.equal(requests.length, count);
    assert.match(await tab.innerText('#teamStatus'), /sync is off/);
    assert.deepEqual(errors, []);
    console.log('OU/AG account and local teams, format grouping, lazy import, sign-out and sync preferences passed.');
  } finally {
    await context.close();
  }
})();
