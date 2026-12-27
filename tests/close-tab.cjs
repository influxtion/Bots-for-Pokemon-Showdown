const assert = require('node:assert/strict');
const launch = require('./browser.cjs');

(async () => {
  const { context, page } = await launch();
  context.setDefaultTimeout(10000);
  // Keep a spare page so that closing the test tab never closes the whole browser.
  await context.newPage();
  const site = 'https://play.pokemonshowdown.com/';
  const open = async (tab) => {
    await tab.bringToFront();
    await tab.goto(site);
    await tab.click('#sb-challenge');
    const room = tab.frameLocator('#sb-practice');
    await room.locator('[aria-label="Play against Brock"]').click();
    await room.frameLocator('#stage iframe').locator('[name=chooseMove]').first().waitFor();
    return room;
  };
  async function closeTab(tab, leave) {
    const dialog = tab.waitForEvent('dialog', {timeout: 5000});
    await tab.close({runBeforeUnload:true});
    const prompt = await dialog;
    assert.equal(prompt.type(), 'beforeunload');
    if (leave) await Promise.all([tab.waitForEvent('close'), prompt.accept()]);
    else await prompt.dismiss();
  }
  try {
    await context.route(site, route => route.fulfill({
      contentType: 'text/html',
      body: '<!DOCTYPE html><style>ul{display:flex;gap:20px;margin:0}li{display:flex}</style><div id="header"><div class="maintabbar"><div class="inner"><ul>' +
        '<li><a class="roomtab cur">Home</a></li></ul></div></div></div>' +
        '<div class="mainmenu"><div class="menugroup"><form class="battleform"></form></div></div>',
    }));
    await context.route('https://35-209-23-208.sslip.io/v1/info', route =>
      route.fulfill({json:{bots:[],capacity:{active:0,max:8}}}));
    const room = await open(page);
    await closeTab(page, false);
    assert.equal(page.isClosed(), false);
    await room.locator('#speed').click();
    await page.click('#sb-bots a');
    await room.locator('#return').waitFor();
    await closeTab(page, false);
    await page.click('#header .roomtab');
    await page.waitForSelector('#sb-practice', {state: 'hidden'});
    await closeTab(page, false);
    await page.click('#sb-match a');
    await room.frameLocator('#stage iframe').locator('[name=chooseMove]').first().waitFor();
    await page.click('#sb-match .closebutton');
    await room.locator('#closeAfter').uncheck();
    await room.locator('#forfeit').click();
    await room.locator('#again').waitFor();
    const unexpected = [];
    page.on('dialog', d => { unexpected.push(d.type()); return d.accept(); });
    await Promise.all([page.waitForEvent('close'), page.close({runBeforeUnload:true})]);
    assert.deepEqual(unexpected, []);
    const next = await context.newPage();
    await open(next);
    await closeTab(next, true);
    assert.ok(next.isClosed());
    console.log('Chrome warned on live battles, cancel preserved play, finished matches closed silently, leave closed the tab.');
  } finally {
    await context.close();
  }
})();
