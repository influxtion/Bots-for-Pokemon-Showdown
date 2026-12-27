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
    if (frame.startsWith('|init|')) client.focusRoom(room);
  };
});
