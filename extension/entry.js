// Isolated world. Never sends a command to the public Showdown server.
function attach() {
  const menu = document.querySelector('.mainmenu .menugroup:has(form.battleform)');
  if (!menu || menu.querySelector('#sb-challenge')) return;
  const row = document.createElement('p');
  const button = document.createElement('button');
  button.id = 'sb-challenge';
  button.type = 'button';
  button.className = 'button';
  button.style.cssText =
    'width:230px;max-width:100%;background:#4779aa;border-color:#234e7c;box-shadow:inset 0 -2px #32638d';
  button.onmouseenter = () => {
    button.style.background = '#366894';
  };
  button.onmouseleave = () => {
    button.style.background = '#4779aa';
  };
  button.textContent = 'Challenge a bot';
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    if (event.isTrusted) openPractice();
  });
  row.append(button);
  menu.append(row);
}
// The simulator lives in a separate extension origin, below Showdown's room tabs.
// Switching rooms hides this frame without unloading the match or its socket.
const practiceUrl = chrome.runtime.getURL('practice.html');
let frame, port, nativeBar, roomState = {};
let returnFocus;
const ordinary = new Set();
function roomTab(id, icon, text, action) {
  const item = document.createElement('li');
  item.id = id;
  const link = document.createElement('a');
  link.className = 'button';
  link.setAttribute('role', 'button');
  link.tabIndex = 0;
  link.style.cursor = 'pointer';
  const symbol = document.createElement('i');
  symbol.className = icon;
  const caption = document.createElement('span');
  caption.textContent = text;
  link.append(symbol, caption);
  const activate = event => {
    event.preventDefault();
    event.stopPropagation();
    if (event.isTrusted) openPractice(action);
  };
  link.onclick = activate;
  link.onkeydown = event => {
    if (event.key === 'Enter' || event.key === ' ') activate(event);
  };
  item.append(link);
  return item;
}
const botsTab = roomTab('sb-bots', 'fa fa-gamepad', 'Bots', 'bots');
const matchTab = roomTab('sb-match', 'text', '', 'battle');
const close = document.createElement('button');
close.type = 'button';
close.className = 'closebutton';
close.title = 'Close battle';
close.setAttribute('aria-label', close.title);
close.innerHTML = '<i class="fa fa-times" aria-hidden="true"></i>';
close.onclick = event => {
  event.stopPropagation();
  if (event.isTrusted) openPractice('close');
};
matchTab.firstChild.style.paddingRight = '22px';
matchTab.append(close);

function drawTabs() {
  if (!frame) return;
  const list = document.querySelector('#header .maintabbar .inner > ul:first-child');
  if (list && botsTab.parentNode !== list) list.append(botsTab);
  if (roomState.opponent) {
    if (list && matchTab.parentNode !== list) list.append(matchTab);
    const label = matchTab.querySelector('span');
    if (label.textContent !== roomState.opponent) label.textContent = roomState.opponent;
    const format = matchTab.querySelector('i');
    if (format.textContent !== roomState.format) format.textContent = roomState.format;
  } else if (matchTab.isConnected) matchTab.remove();
  const last = roomState.opponent ? matchTab : botsTab;
  const bar = list?.closest('.maintabbar');
  const fits = !!bar && window.innerWidth >= 540 && bar.offsetWidth > 0 &&
    last.getBoundingClientRect().right <= bar.getBoundingClientRect().right - 28;
  if (nativeBar !== fits) {
    nativeBar = fits;
    frame.style.top = fits ? '56px' : '0';
    frame.style.height = fits ? 'calc(100% - 56px)' : '100%';
    frame.style.zIndex = fits ? '15' : '2147483646';
    port?.postMessage({ nativeBar });
  }
  const visible = !frame.hidden && fits;
  if (visible) {
    for (const el of ordinary) if (!el.isConnected) ordinary.delete(el);
    for (const el of document.querySelectorAll('#header .roomtab.cur')) {
      ordinary.add(el);
      el.classList.remove('cur');
    }
  } else {
    for (const el of ordinary) if (el.isConnected) el.classList.add('cur');
    ordinary.clear();
  }
  for (const item of [botsTab, matchTab]) {
    const current = visible && (item === matchTab) === !!roomState.battle;
    item.firstChild.classList.toggle('cur', current);
    if (current) item.firstChild.setAttribute('aria-current', 'page');
    else item.firstChild.removeAttribute('aria-current');
  }
}
function openPractice(action) {
  if (!frame) {
    frame = document.createElement('iframe');
    frame.id = 'sb-practice';
    frame.title = 'Showdown Bots';
    frame.style.cssText = 'position:fixed;left:0;width:100%;border:0;background:#eff4f8';
    frame.src = practiceUrl;
    document.body.append(frame);
  }
  if (frame.hidden || document.activeElement !== frame) returnFocus = document.activeElement;
  for (const room of document.querySelectorAll('body > .ps-room:not([inert])')) {
    room.dataset.sbParked = '';
    room.inert = true;
  }
  frame.hidden = false;
  frame.style.display = 'block';
  drawTabs();
  frame.focus();
  if (action) port?.postMessage({ action });
}
function hidePractice() {
  if (!frame || frame.hidden) return;
  for (const room of document.querySelectorAll('[data-sb-parked]')) {
    room.inert = false;
    delete room.dataset.sbParked;
  }
  frame.hidden = true;
  frame.style.display = 'none';
  drawTabs();
  if (document.activeElement === frame && returnFocus?.isConnected) returnFocus.focus();
}
document.addEventListener('click', event => {
  if (event.target.closest('#header a.roomtab, .tablist a.roomtab')) hidePractice();
}, true);
window.addEventListener('popstate', hidePractice);
window.addEventListener('resize', drawTabs);
chrome.runtime.onConnect.addListener(channel => {
  if (!frame || channel.name !== 'rooms' || channel.sender.url !== practiceUrl) return;
  port = channel;
  port.onMessage.addListener(message => {
    if (message.action === 'home' || message.action === 'teambuilder') {
      hidePractice();
      const selector = message.action === 'home' ? '#header .roomtab[href="/"]' :
        '#header .roomtab[href="/teambuilder"], .mainmenu button[value="teambuilder"]';
      document.querySelector(selector)?.click();
    } else {
      roomState = message;
      drawTabs();
    }
  });
  port.onDisconnect.addListener(() => {
    if (channel === port) port = null;
  });
  port.postMessage({ nativeBar });
});
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.action !== 'openPractice' || sender.id !== chrome.runtime.id) return;
  openPractice();
  respond(true);
});
attach();
let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    if (!document.getElementById('sb-challenge')) attach();
    if (frame && (!botsTab.isConnected || (roomState.opponent && !matchTab.isConnected))) drawTabs();
  });
}).observe(document.body, { subtree: true, childList: true });
chrome.runtime.sendMessage('showdownReady').then(requested => {
  if (requested) openPractice();
});

// Only the extension's practice page can request team names or a selected roster.
function gen9(format) {
  return /^gen9(?![0-9])[a-z0-9]*$/.test(format);
}
function localTeams() {
  const rows = (
    localStorage.getItem('showdown_teams') ||
    localStorage.getItem('showdown_teams_local') ||
    ''
  ).split('\n');
  const teams = [];
  for (const [index, row] of rows.entries()) {
    const sep = row.indexOf('|');
    if (sep < 0 || row.length > 9000 || sep === row.length - 1) continue;
    const head = row.slice(0, sep).replace(/^\d+\[/, '');
    const end = head.indexOf(']');
    const format = end > 0 ? head.slice(0, end) : 'gen9';
    if (!gen9(format)) continue;
    const name = head.slice(end + 1).slice(0, 150) || 'Untitled team';
    teams.push({ key: String(index), format, name, packed: row.slice(sep + 1) });
  }
  return teams;
}

// Use Showdown's own read-only Teambuilder requests in the open site tab.
// The browser handles the Showdown session. No cookies or credentials are read.
async function readAccount(id) {
  const url = new URL('/~~showdown/action.php', location.origin);
  url.searchParams.set('act', id ? 'getteam' : 'getteams');
  if (id) url.searchParams.set('teamid', id);
  const res = await fetch(url, {
    credentials: 'same-origin', mode: 'same-origin', redirect: 'error',
    cache: 'no-store', signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw Error('Showdown unavailable');
  const data = JSON.parse((await res.text()).replace(/^\]/, ''));
  if (data.actionerror) throw Error('Account teams unavailable');
  return data;
}
async function accountTeams() {
  if (JSON.parse(localStorage.getItem('showdown_prefs') || '{}')?.nosyncteams)
    return { teams: [], syncOff: true };
  const { teams } = await readAccount();
  return {
    teams: teams.filter(t => gen9(t.format) && /^\d+$/.test(t.teamid) && t.capacity !== 24)
      .map(t => ({
        key: 'account-' + t.teamid,
        format: t.format,
        name: String(t.name || 'Untitled team').slice(0, 150),
      })),
  };
}
async function teamRequest(msg) {
  const local = localTeams();
  if (msg.key === undefined) {
    const account = await accountTeams().catch(() => ({ teams: [], unavailable: true }));
    return { ...account, teams: [...account.teams, ...local.map(({ key, format, name }) => ({ key, format, name }))] };
  }
  const remote = msg.key.startsWith('account-');
  // Recheck membership in case the tab changed accounts or a team moved.
  const choices = remote ? (await accountTeams()).teams : local;
  const choice = choices.find(t => t.key === msg.key && t.name === msg.name && t.format === msg.format);
  if (!choice) return {};
  const packed = remote ? (await readAccount(choice.key.slice(8))).team : choice.packed;
  return typeof packed === 'string' && packed.length <= 8192 ? { packed } : {};
}
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (sender.url !== chrome.runtime.getURL('practice.html') || msg?.action !== 'teams') return;
  teamRequest(msg).then(respond, () => respond({}));
  return true;
});
