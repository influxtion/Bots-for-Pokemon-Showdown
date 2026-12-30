import { CloudSeat, capacity } from './cloud.js';
import { describe, reportUrl } from './report.js';

const $ = (id) => document.getElementById(id);
const random = 'gen9randombattle';
const formats = { gen9randombattle: 'Random Battle', gen9ou: 'OU', gen9anythinggoes: 'Anything Goes' };
const trainers = [
  [
    'foulplay',
    'Red',
    'red',
    'Foul Play',
    'Hard',
    'Plans several turns ahead and tests his moves against possible team lineups.',
  ],
  [
    'foulplay-medium',
    'Cynthia',
    'cynthia',
    'Foul Play Medium',
    'Medium',
    'Takes more risks than Red and spends less time weighing her options.',
  ],
  [
    'foulplay-casual',
    'Blue',
    'blue',
    'Foul Play Casual',
    'Medium',
    'Guesses your team on the fly and sometimes picks the second-best move.',
  ],
  [
    'metamon',
    'N',
    'n',
    'Metamon',
    'Hard',
    'Chooses moves with Kakuna, a model trained on competitive battles.',
  ],
  [
    'heuristic',
    'Brock',
    'brock',
    'Heuristic',
    'Easy',
    'Sets entry hazards, heals at low HP and switches out of bad matchups.',
  ],
  [
    'greedy',
    'Barry',
    'barry',
    'Greedy',
    'Easy',
    'Goes for the biggest hit every turn. Only switches when forced.',
  ],
  [
    'random',
    'Youngster Joey',
    'youngster',
    'Random',
    'Easy',
    'Picks moves at random and sometimes switches even when he could attack.',
  ],
].map(([id, name, avatar, model, level, description]) => {
  const account = id.startsWith('foulplay') ? 'FoulPlay' : id === 'metamon' ? 'Metamon' : null;
  return {
    id,
    name,
    avatar,
    model,
    level,
    description,
    account,
    formats: account === 'FoulPlay' ? Object.keys(formats) : [account ? 'gen9ou' : random],
  };
});
let format = random,
  trainer = trainers[0],
  active = null,
  fast = false,
  info;
function error(message = '') {
  $('error').hidden = !message;
  $('error').textContent = message;
}
function chooseTrainer(t) {
  trainer = t;
  error();
  for (const button of document.querySelectorAll('[data-bot]')) {
    const selected = button.dataset.bot === t.id;
    button.setAttribute('aria-pressed', selected);
    button.parentElement.classList.toggle('selected', selected);
  }
  $('hero').src = 'trainers/' + t.avatar + '.png';
  $('name').textContent = t.name;
  $('model').textContent = t.model;
  $('level').textContent = t.level + ' · ' + (t.account ? 'Cloud' : 'Local');
  $('challenge').textContent = 'Challenge ' + t.name;
}
function render() {
  error();
  const custom = format !== random;
  $('format').value = format;
  $('lobby').classList.toggle('custom', custom);
  $('teams').hidden = !custom;
  $('randomTeam').hidden = custom;
  const roster = trainers.filter((t) => t.formats.includes(format));
  $('roster').replaceChildren();
  for (const level of ['Hard', 'Medium', 'Easy']) {
    const items = roster.filter((t) => t.level === level);
    if (!items.length) continue;
    const group = document.createElement('details');
    group.open = true;
    group.className = 'group';
    group.innerHTML =
      '<summary><i class="fa fa-caret-right" aria-hidden="true"></i> ' +
      level +
      ' <small>(' +
      items.length +
      ')</small></summary>';
    for (const t of items) {
      const row = document.createElement('div');
      row.className = 'row';
      const button = document.createElement('button');
      button.className = 'trainer';
      button.dataset.bot = t.id;
      button.innerHTML =
        '<img alt="" src="trainers/' +
        t.avatar +
        '.png">' +
        '<span class="identity"><strong>' +
        t.name +
        '</strong><small>' +
        t.model +
        '</small></span>' +
        '<span class="description">' +
        t.description +
        '</span>' +
        '<span class="source"><i aria-hidden="true" class="fa fa-' +
        (t.account ? 'cloud' : 'desktop') +
        '"></i> ' +
        (t.account ? 'Cloud' : 'Local') +
        '</span>';
      button.onclick = () => chooseTrainer(t);
      const play = document.createElement('button');
      play.className = 'play';
      play.textContent = 'Play';
      play.setAttribute('aria-label', 'Play against ' + t.name);
      play.onclick = () => {
        if (active || $('start').disabled) return;
        chooseTrainer(t);
        start();
      };
      row.append(button, play);
      group.append(row);
    }
    $('roster').append(group);
  }
  for (const b of document.querySelectorAll('[data-format]'))
    b.setAttribute('aria-pressed', format === b.dataset.format);
  $('notice').textContent = custom
    ? 'Cloud bots receive their team and their view of the battle.'
    : 'Cloud bots receive their view of the battle. Local bots run in Chrome.';
  chooseTrainer(roster.includes(trainer) ? trainer : roster[0]);
}
function changeFormat(value) {
  if (active) return;
  const enteringTeams = format === random && value !== random;
  format = value;
  render();
  if (format !== random) {
    showTeams();
    if (enteringTeams) loadTeams();
  }
}
$('format').onchange = () => changeFormat($('format').value);
for (const button of document.querySelectorAll('[data-format]'))
  button.onclick = () => changeFormat(button.dataset.format);

const embedded = window.parent !== window;
let host;
function syncTabs() {
  if (!host) return;
  const battle = $('lobby').hidden;
  host.postMessage({
    battle,
    opponent: $('battleTab').hidden ? '' : 'You vs. ' + trainer.name,
    format: formats[format],
  });
  const bar = document.querySelector('.userbar');
  const dest = document.documentElement.classList.contains('nativeBar')
    ? document.querySelector(battle ? '.tools' : '.heading')
    : document.querySelector('.topbar');
  if (bar.parentNode !== dest) dest.append(bar);
}
async function connectRooms() {
  const { id } = await chrome.tabs.getCurrent();
  host = chrome.tabs.connect(id, { name: 'rooms', frameId: 0 });
  host.onMessage.addListener(message => {
    if ('nativeBar' in message) {
      document.documentElement.classList.toggle('nativeBar', message.nativeBar);
      syncTabs();
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    if (message.action === 'bots') $('botsTab').click();
    if (active && message.action === 'battle') $('battleTab').click();
    if (active && message.action === 'close') $('closeBattle').click();
  });
  host.onDisconnect.addListener(() => {
    host = null;
    document.documentElement.classList.remove('nativeBar');
    document.querySelector('.topbar').append(document.querySelector('.userbar'));
  });
  syncTabs();
}
$('home').onclick = async () => {
  if (host) return host.postMessage({ action: 'home' });
  const { openerTabId } = await chrome.tabs.getCurrent();
  const tabs = await chrome.tabs.query({ url: 'https://play.pokemonshowdown.com/*' });
  const tab = tabs.find((t) => t.id === openerTabId) || tabs[0];
  if (!tab) return chrome.tabs.create({ url: 'https://play.pokemonshowdown.com/' });
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
};
function showRoom(inBattle) {
  $('battleTab').hidden = $('closeBattle').hidden = !active;
  $('cloud').hidden = !!active;
  $('arena').hidden = !active;
  $('arena').classList.toggle('parked', !!active && !inBattle);
  $('arena').inert = !inBattle;
  $('lobby').hidden = inBattle;
  $('resume').hidden = !active;
  for (const el of document.querySelectorAll('#setup,.formats,.row')) el.inert = !!active;
  $('lobby').classList.toggle('watching', !!active);
  for (const tab of ['botsTab', 'battleTab']) {
    if ((tab === 'battleTab') === inBattle) $(tab).setAttribute('aria-current', 'page');
    else $(tab).removeAttribute('aria-current');
  }
  document.title = inBattle ? 'You vs. ' + trainer.name + ' – Showdown Bots' : 'Bots – Pokémon Showdown';
  syncTabs();
  if (inBattle) window.scrollTo(0, 0);
}
$('botsTab').onclick = () => (active?.ended ? closeBattle() : showRoom(false));
$('battleTab').onclick = $('return').onclick = () => showRoom(true);
async function refresh() {
  $('cloud').disabled = true;
  try {
    info = await capacity();
    const { active, max } = info.capacity;
    $('cloud').textContent =
      active >= max ? 'Cloud busy · Queue open' : 'Cloud online · ' + (max - active) + ' slots free';
    $('cloud').classList.add('online');
  } catch {
    info = null;
    $('cloud').textContent = 'Cloud offline · Retry';
    $('cloud').classList.remove('online');
  } finally {
    $('cloud').disabled = false;
  }
}
$('cloud').onclick = refresh;
refresh();
render();

const simulation = () => import('./simulation.js');

async function previewTeam(field, preview) {
  const [sim, { default: offsets }] = await Promise.all([simulation(), import('./icons.js')]);
  const pokemon = sim.rosterIcons(field.value);
  if (!pokemon.length) return;
  const icons = document.createElement('span');
  icons.className = 'icons';
  for (const { id, num, name } of pokemon) {
    const pos = offsets[id] ?? (num > 0 && num <= 1025 ? num : 0);
    const icon = document.createElement('i');
    icon.style.backgroundPosition = '-' + (pos % 12) * 40 + 'px -' + Math.floor(pos / 12) * 30 + 'px';
    icon.title = name;
    icons.append(icon);
  }
  const edit = document.createElement('span');
  edit.textContent = 'Edit';
  preview.replaceChildren(icons, edit);
  preview.setAttribute(
    'aria-label',
    'Edit ' +
      (field.id === 'player' ? 'your team' : 'opponent’s team') +
      ' — ' +
      pokemon.map((p) => p.name).join(', '),
  );
  preview.hidden = false;
  field.hidden = true;
}
let teamSource, savedTeams = [];
const teamSlots = ['player', 'bot'];
function teamStatus(message) {
  $('teamStatus').textContent = message;
  $('teamStatus').hidden = !message;
}
function showTeams() {
  for (const slot of teamSlots) {
    const select = $(slot + 'Team');
    const selected = select.value;
    select.querySelectorAll('optgroup').forEach(group => group.remove());
    for (const matching of [true, false]) {
      for (const account of [true, false]) {
        const group = document.createElement('optgroup');
        group.label = (account ? 'Showdown account' : 'This browser') +
          ' · ' + (matching ? formats[format] : 'Other Gen 9');
        for (const team of savedTeams) {
          if ((team.format === format) !== matching || team.key.startsWith('account-') !== account) continue;
          const label = formats[team.format] || team.format.slice(4).toUpperCase() || 'Gen 9';
          group.append(new Option(matching ? team.name : '[' + label + '] ' + team.name, team.key));
        }
        if (group.childElementCount) select.append(group);
      }
    }
    select.value = selected;
    // Retain an already imported copy even if its source was removed.
    if (select.selectedIndex < 0) select.value = $(slot).value ? 'paste' : '';
  }
}
async function loadTeams() {
  if ($('import').disabled) return;
  $('import').disabled = true;
  teamStatus('Loading Showdown teams…');
  try {
    const { id, openerTabId } = await chrome.tabs.getCurrent();
    const tabs = await chrome.tabs.query({ url: 'https://play.pokemonshowdown.com/*', currentWindow: true });
    const source = embedded ? { id } : tabs.find(t => t.id === openerTabId) || tabs[0];
    if (!source) throw Error();
    const { teams, unavailable, syncOff } = await chrome.tabs.sendMessage(source.id, { action: 'teams' });
    if (!Array.isArray(teams) || teams.some(t => typeof t.key !== 'string')) throw Error();
    teamSource = source.id;
    savedTeams = teams;
    if (syncOff) teamStatus('Team sync is off in Showdown. Only browser teams are shown.');
    else if (unavailable) teamStatus('Account teams unavailable. Sign in on Showdown and refresh teams.');
    else if (!teams.length) teamStatus('No Gen 9 teams found. Sign in on Showdown or save a team, then refresh.');
    else {
      const count = teams.filter(t => t.key.startsWith('account-')).length;
      const sources = [];
      if (count) sources.push(count + ' from your account');
      if (teams.length > count) sources.push((teams.length - count) + ' in this browser');
      teamStatus(sources.join(' · '));
    }
  } catch {
    savedTeams = [];
    teamStatus('Open or reload Pokémon Showdown in this window, then click Refresh teams.');
  } finally {
    showTeams();
    $('import').disabled = false;
  }
}
$('import').onclick = loadTeams;
for (const slot of teamSlots) {
  const select = $(slot + 'Team'),
    field = $(slot);
  const preview = document.createElement('button');
  preview.className = 'teamPreview';
  preview.hidden = true;
  preview.onclick = () => {
    preview.hidden = true;
    field.hidden = false;
    field.focus();
  };
  field.before(preview);
  const prompt = new Option('Choose a team…', '', true, true);
  prompt.disabled = true;
  select.add(prompt);
  field.hidden = true;
  select.add(new Option('Paste export', 'paste'));
  select.add(new Option('Sample OU team', 'sample'));
  field.oninput = () => {
    select.value = 'paste';
    error();
  };
  select.onchange = async () => {
    error();
    const team = savedTeams.find(t => t.key === select.value);
    preview.hidden = true;
    field.hidden = false;
    field.value = '';
    field.disabled = true;
    select.disabled = true;
    $('start').disabled = true;
    for (const play of document.querySelectorAll('.play')) play.disabled = true;
    try {
      if (select.value === 'sample') field.value = await (await fetch('sample.txt')).text();
      else if (select.value !== 'paste') {
        if (!team) throw Error('Refresh teams.');
        const { packed } = await chrome.tabs.sendMessage(teamSource, { action: 'teams', ...team });
        if (!packed) throw Error('The team changed. Refresh teams.');
        field.value = (await simulation()).unpack(packed);
      }
      if (field.value) await previewTeam(field, preview);
    } catch {
      field.value = '';
      error('Could not read that team. Refresh teams or paste the export.');
      select.value = 'paste';
    } finally {
      field.disabled = false;
      select.disabled = false;
      $('start').disabled = !!document.querySelector('textarea:disabled');
      for (const play of document.querySelectorAll('.play')) play.disabled = $('start').disabled;
    }
  };
}

// Chrome may cancel the navigation. Leave the session intact until pagehide.
function warnBeforeLeaving(event) {
  event.preventDefault();
  event.returnValue = true;
}

function dispose() {
  window.removeEventListener('beforeunload', warnBeforeLeaving);
  const previous = active;
  active = null;
  $('loading').close();
  $('confirm').close();
  showRoom(false);
  $('stage').replaceChildren();
  previous?.match?.dispose();
  return previous?.ended ? previous.cleanup : previous?.seat?.close();
}
function stop() {
  Promise.resolve(dispose()).then(refresh);
}
// A failed battle is discarded, so keep what a bug report needs until the next one starts.
let failed;
function battleDetails() {
  return { format: formats[format], opponent: trainer.name, turn: active?.match?.game?.turn };
}
const bugReport = () => reportUrl((!active && failed) || battleDetails());
for (const link of document.querySelectorAll('.report'))
  for (const type of ['click', 'auxclick']) link.addEventListener(type, () => (link.href = bugReport()));

function fail(session, reason) {
  if (session !== active) return;
  failed = { ...battleDetails(), problem: describe(reason) };
  stop();
  error(
    reason instanceof TypeError
      ? 'Connection or simulator error. Check your connection and try again.'
      : reason.message,
  );
  $('error').scrollIntoView({ block: 'nearest' });
}

function loadClient(session) {
  const frame = document.createElement('iframe');
  frame.title = 'Private Showdown battle';
  frame.src = 'client/practice-client.html';
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('The battle screen did not load.')), 15000);
    frame.onload = () => {
      clearTimeout(timer);
      if (frame.contentWindow?.receiveFrame) resolve(frame.contentWindow);
      else reject(Error('Unable to load the battle screen.'));
    };
  });
  $('stage').replaceChildren(frame);
  return ready;
}
function setFast(value) {
  fast = value;
  $('speed').setAttribute('aria-pressed', value);
  const client = active.client;
  client.Storage.prefs('noanim', value);
  if (value) client.app.rooms[active.match.room]?.battle?.seekTurn(Infinity);
}
async function start() {
  if (active) return;
  const session = (active = {});
  failed = null;
  const current = () => session === active;
  const status = (text) => {
    if (current()) $('progress').textContent = text;
  };
  const failure = (reason) => fail(session, reason);
  error();
  $('loadingSprite').src = $('hero').src;
  $('loadingTitle').textContent = 'Challenging ' + trainer.name;
  status('Preparing the battle…');
  $('loading').showModal();
  try {
    const sim = await simulation();
    if (!current()) return;
    const teams =
      format === random
        ? null
        : {
            player: sim.checkTeam($('player').value, format, 'Your team'),
            bot: sim.checkTeam($('bot').value, format, 'Bot team'),
          };
    const choose = (choice) => {
      if (!current() || session.ended) return;
      try {
        session.match.bot(choice);
      } catch (reason) {
        failure(reason);
      }
    };
    if (trainer.account) {
      if (info && !info.bots.some((b) => b.id === trainer.id && b.available && b.formats.includes(format))) {
        throw Error(
          'The server is not offering this bot for this format. Refresh cloud status or choose another trainer.',
        );
      }
      session.seat = new CloudSeat({ choose, fail: failure, status });
      await session.seat.start(trainer.id, format, teams?.bot.exported);
    } else session.seat = sim.localSeat(trainer.id, choose);
    if (!current()) return;
    status('Opening the battle…');
    showRoom(true);
    $('again').hidden = true;
    $('matchup').textContent = 'You vs. ' + trainer.name;
    $('battleFormat').textContent = formats[format];
    const client = (session.client = await loadClient(session));
    if (!current()) return;
    const match = (session.match = new sim.Match({
      trainer,
      format,
      teams,
      human: client.receiveFrame,
      opponent: (frame) => session.seat.send(frame),
      onState: (requests) => {
        $('status').textContent = requests.p1 ? 'Your turn' : trainer.name + ' is thinking…';
      },
      onEnd: (winner) => {
        window.removeEventListener('beforeunload', warnBeforeLeaving);
        session.ended = true;
        session.cleanup = session.seat.close();
        $('confirm').close();
        // A finished match must never leave the trainer list locked.
        if (session.closeOnEnd || !$('lobby').hidden) {
          queueMicrotask(() => {
            if (current()) closeBattle();
          });
          return;
        }
        $('status').textContent = winner
          ? winner === 'Player'
            ? 'You won!'
            : trainer.name + ' won'
          : 'Draw';
        $('again').hidden = false;
      },
    }));
    client.lookupCommand = sim.lookupCommand;
    client.bugReport = bugReport;
    client.confirmForfeit = () => {
      if (current() && !session.ended) $('closeBattle').click();
    };
    client.onDecision = (command) => {
      if (!current() || session.ended) return;
      try {
        if (command.startsWith(match.room + '|/')) {
          if (/\|\/(choose|team|switch) /.test(command))
            $('status').textContent = trainer.name + ' is thinking…';
          if (command.includes('|/undo')) $('status').textContent = 'Your turn';
          match.input(command);
        }
      } catch (reason) {
        failure(reason);
      }
    };
    setFast(fast);
    window.addEventListener('beforeunload', warnBeforeLeaving);
    match.start();
    $('loading').close();
    window.scrollTo(0, 0);
  } catch (reason) {
    failure(reason);
  }
}
$('speed').onclick = () => setFast(!fast);
$('start').onclick = start;
function closeBattle() {
  stop();
  $('botsTab').focus();
}
$('closeBattle').onclick = () => {
  if (active.ended) return closeBattle();
  $('closeAfter').checked = true;
  $('confirm').showModal();
  $('stay').focus();
};
$('cancel').onclick = stop;
$('loading').oncancel = stop;
$('stay').onclick = () => $('confirm').close();
$('forfeit').onclick = () => {
  $('confirm').close();
  try {
    active.closeOnEnd = $('closeAfter').checked;
    if (!active.closeOnEnd) showRoom(true);
    active.match.forfeit();
    if (!active.closeOnEnd) $('again').focus();
  } catch (reason) {
    fail(active, reason);
  }
};
$('again').onclick = async () => {
  const session = active;
  await session.cleanup;
  if (session === active) {
    dispose();
    start();
  }
};
if (embedded) {
  connectRooms();
  document.querySelector('a[href$="/teambuilder"]').onclick = event => {
    if (!host) return;
    event.preventDefault();
    host.postMessage({ action: 'teambuilder' });
  };
}
window.addEventListener('pagehide', () => active?.seat?.close());
