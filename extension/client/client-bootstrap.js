// The classic practice client talks to an in-memory Showdown simulation.
'use strict';
const server = { id: 'desktop-practice', host: 'localhost', port: 443 };
window.Config = {
  server,
  defaultserver: server,
  practiceSocketUrl: 'in-memory',
  testclient: true,
  roomsFirstOpenScript() {},
  bannedHosts: [],
  whitelist: [],
  customcolors: {},
  routes: {
    client: 'play.pokemonshowdown.com',
    root: 'pokemonshowdown.com',
    dex: 'dex.pokemonshowdown.com',
    replays: 'replay.pokemonshowdown.com',
    users: 'pokemonshowdown.com/users',
    teams: 'teams.pokemonshowdown.com',
  },
};
window.exports = window;
window.practiceTransport = {
  readyState: 1,
  close() {},
  send(command) {
    queueMicrotask(() => window.onDecision?.(command));
  },
};
document.addEventListener('DOMContentLoaded', () => {
  Dex.resourcePrefix = 'https://play.pokemonshowdown.com/';
  Dex.fxPrefix = Dex.resourcePrefix + 'fx/';
  Storage.prefs('theme', localStorage.getItem('bots-theme') === 'dark' ? 'dark' : 'light');
  Storage.prefs('mute', true);
  const client = new App();
  client.user.loaded = true;
  window.practiceTransport.onopen();
  client.receive('|updateuser| Player|1|1');
  window.receiveFrame = (room, frame) => {
    client.receive('>' + room + '\n' + frame);
    if (frame.startsWith('|init|')) {
      client.focusRoom(room);
      installPracticeChat(client.rooms[room]);
    }
  };
});

// Use the classic battle input, history, and log. Keep chat out of the simulator
// protocol, including text containing pipes, HTML, newlines, or a second command.
function installPracticeChat(room) {
  const input = room.$chatbox?.[0];
  if (!input) return;
  input.maxLength = 1000;
  input.setAttribute('aria-label', 'Private battle chat and commands');
  const hint = () => { input.placeholder = 'Private chat · /help for commands'; };
  input.addEventListener('focus', hint);
  input.addEventListener('blur', hint);
  hint();
  const log = room.$chatFrame[0];
  const commands = ['dt', 'data', 'weak', 'weakness', 'eff', 'effectiveness', 'coverage', 'learn', 'randbats',
    'calc', 'bug', 'move', 'switch', 'team', 'undo', 'forfeit', 'roll', 'help', 'clear'];
  room.handleTabComplete = () => {
    const value = input.value.toLowerCase();
    if (!/^[/!][a-z]+$/.test(value)) return false;
    const match = commands.find(cmd => cmd.startsWith(value.slice(1)));
    if (!match) return false;
    input.value = value[0] + match + ' ';
    return true;
  };
  function write(title, lines = [], kind = 'command') {
    const row = document.createElement('div');
    row.className = 'practice-chat ' + kind;
    const heading = document.createElement('strong');
    heading.textContent = title;
    row.append(heading);
    for (const line of lines) {
      const text = document.createElement(kind === 'message' ? 'span' : 'div');
      text.textContent = line;
      row.append(text);
    }
    room.$chat[0].append(row);
    log.scrollTop = log.scrollHeight;
    return row;
  }
  function action(command, target) {
    if (room.battleEnded) return write('This battle has ended.');
    if (command === 'forfeit' || command === 'ff') return window.confirmForfeit();
    const button = { move: 'chooseMove', switch: 'chooseSwitch', team: 'chooseTeamPreview', undo: 'undoChoice' }[command];
    const controls = room.$controls[0];
    const available = [...controls.querySelectorAll('button[name="' + button + '"]:enabled:not(.disabled)')];
    const tera = command === 'move' && /\s+tera(?:stallize)?$/i.test(target);
    if (tera) target = target.replace(/\s+tera(?:stallize)?$/i, '');
    const pick = available.find(el => {
      if (command === 'undo') return !target;
      if (command === 'move') return target && (el.value === target || toID(el.dataset.move) === toID(target));
      return /^[1-6]$/.test(target) && Number(el.value) + 1 === Number(target);
    });
    if (!pick) return write('That choice is unavailable. Check the battle controls or type /help.');
    if (tera) {
      const checkbox = controls.querySelector('input[name=terastallize]:enabled');
      if (!checkbox) return write('Terastallization is unavailable.');
      if (!checkbox.checked) checkbox.click();
    }
    pick.click();
  }
  room.parseCommand = raw => {
    const text = raw.trim();
    if (!/^[/!]/.test(text) || text.startsWith('//')) {
      write('Player: ', [text.startsWith('//') ? text.slice(1) : text], 'message');
      return '';
    }
    const [, name, target] = text.match(/^.(\S*)\s*(.*)$/s);
    const cmd = name.toLowerCase();
    try {
      if (/[\r\n|]/.test(text)) {
        write('Use one command at a time.');
      } else if (cmd === 'clear') {
        for (const el of log.querySelectorAll('.practice-chat')) el.remove();
      } else if (cmd === 'calc' || cmd === 'damagecalc') {
        const link = document.createElement('a');
        link.href = 'https://calc.pokemonshowdown.com/';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Open the damage calculator';
        write('Damage calculator · ').append(link);
      } else if (cmd === 'bug' || cmd === 'report') {
        const link = document.createElement('a');
        link.href = window.bugReport();
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Write a report on GitHub';
        write('Found a bug? · ').append(link);
      } else if (['move', 'switch', 'team', 'undo', 'forfeit', 'ff'].includes(cmd)) {
        action(cmd, target);
      } else {
        const answer = window.lookupCommand(cmd, target);
        write(answer.title, answer.lines);
      }
    } catch {
      write('Could not run that command. Type /help for examples.');
    }
    return '';
  };
}
