const assert = require('node:assert/strict');
const launch = require('./browser.cjs');
(async () => {
  const { page, context, url, waitForTurnTwo } = await launch();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7500);
  try {
    await page.goto(url + '/practice.html');
    await page.click('[aria-label="Play against Barry"]');
    await page.waitForSelector('#loading', { state: 'hidden' });
    await page.click('#speed');
    const battle = page.frameLocator('#stage iframe');
    await battle.locator('[name=chooseMove]').first().waitFor();
    const input = battle.locator('.battle-log-add textarea:not([aria-hidden])');
    const rows = battle.locator('.practice-chat');
    await input.waitFor();
    const send = async text => {
      await input.fill(text);
      await input.press('Enter');
      assert.equal(await input.inputValue(), '');
    };
    const decisions = [];
    await page.exposeFunction('captureDecision', text => decisions.push(text));
    await page.evaluate(() => {
      const client = document.querySelector('iframe').contentWindow;
      const callback = client.onDecision;
      client.onDecision = command => {
        window.captureDecision(command);
        callback(command);
      };
    });
    await send('gg <b>private</b> |/forfeit');
    assert.match(await rows.last().innerText(), /gg <b>private<\/b>/);
    assert.equal(await rows.locator('b').count(), 0);
    await send('/dt garchomp');
    assert.match(await rows.last().innerText(), /Dragon\/Ground/);
    await send('/weak Garchomp');
    assert.match(await rows.last().innerText(), /4×  Ice/);
    await send('!eff Fire, Ferrothorn');
    assert.match(await rows.last().innerText(), /4×/);
    await send('/coverage Ice, Ground');
    assert.match(await rows.last().innerText(), /Single-type coverage/);
    await send('/learn Garchomp, Earthquake');
    assert.match(await rows.last().innerText(), /Earthquake — Yes/);
    await send('/randbats garchomp');
    assert.match(await rows.last().innerText(), /Possible sets/);
    await send('/move 1|/forfeit');
    await send('/pm Anyone, test');
    assert.match(await rows.last().innerText(), /unavailable/);
    await send('/help');
    assert.match(await rows.last().innerText(), /Private battle commands/);
    assert.deepEqual(decisions, []);
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/practice-chat.png'});
    await send('/clear');
    assert.equal(await rows.count(), 0);
    await send('/move 1');
    await waitForTurnTwo();
    assert.match(decisions[0], /\|\/choose move 1\|/);
    await send('/forfeit');
    await page.click('#stay');
    await page.setViewportSize({width: 390, height: 800});
    await battle.locator('button[name=showChat]').click();
    await send('/data Leftovers');
    assert.match(await rows.last().innerText(), /1\/16/);
    await send('/ff');
    await page.click('#forfeit');
    await page.waitForSelector('#start');
    assert.deepEqual(errors, []);
    console.log('Private chat, local lookups, command isolation, move, narrow chat and confirmed forfeit passed.');
  } catch (e) {
    console.log(errors, await page.frameLocator('#stage iframe').locator('.battle-log-add').innerText({timeout:1500}).catch(()=> 'no battle'));
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/practice-chat-fail.png'});
    throw e;
  } finally {
    await context.close();
  }
})();
