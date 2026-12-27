const site = 'https://play.pokemonshowdown.com/';
const pending = new Set();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message === 'showdownReady' && sender.tab && sender.frameId === 0 &&
      sender.origin === 'https://play.pokemonshowdown.com') {
    respond(pending.delete(sender.tab.id));
  }
});
async function openPractice(source) {
  // Target the Showdown tab the user is playing in, including after a browser restart.
  const matches = await chrome.tabs.query({ url: site + '*', windowId: source.windowId });
  const tab = matches.find(t => t.id === source.id) || matches.sort((a,b) => b.lastAccessed - a.lastAccessed)[0];
  if (!tab) {
    const created = await chrome.tabs.create({ url: site, windowId: source.windowId });
    pending.add(created.id);
    return;
  }
  if (!tab.active) await chrome.tabs.update(tab.id, { active: true });
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'openPractice' }, { frameId: 0 });
  } catch {
    // A tab open before installation needs a refresh. Never reload a live game for the user.
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setTitle({ tabId: tab.id, title: 'Refresh Showdown to enable bots' });
  }
}
chrome.action.onClicked.addListener(openPractice);
chrome.tabs.onRemoved.addListener((tab) => {
  pending.delete(tab);
  chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [tab + 1] }).catch(() => {});
});
