import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Match, checkTeam } from '../src/simulation.js';
const format = 'gen9ou';
const sample = fs.readFileSync('extension/sample.txt', 'utf8');
const teams = {
  player: checkTeam(
    sample.replace('Great Tusk @ Booster Energy', 'PrivateNick (Great Tusk) @ Lum Berry'),
    format,
    'Player',
  ),
  bot: checkTeam(sample, format, 'Bot'),
};
const player = [],
  bot = [];
const match = new Match({
  format,
  teams,
  trainer: { avatar: 'red', account: 'FoulPlay', name: 'Red' },
  human: (room, frame) => player.push(frame),
  opponent: (frame) => bot.push(frame),
  onState: () => {},
  onEnd: () => {},
});
match.start();
assert.ok(player.join('\n').includes('PrivateNick'));
assert.ok(player.join('\n').includes('lumberry'));
assert.ok(!bot.join('\n').includes('PrivateNick'));
assert.ok(!bot.join('\n').includes('lumberry'));
assert.ok(bot.join('\n').includes('|player|p2|FoulPlay|'));
assert.ok(player.join('\n').includes('|player|p2|Red|'));
const request = JSON.parse(bot.at(-1).split('|request|')[1]);
assert.equal(request.side.id, 'p2');
assert.equal(request.side.name, 'FoulPlay');
const count = bot.length;
match.input(match.room + '|/team 123456|' + match.requests.p1);
assert.equal(bot.length, count);
match.bot({ room: match.room, choice: '/team 123456', rqid: request.rqid });
assert.equal(match.game.turn, 1);
assert.ok(!bot.join('\n').includes('lumberry'));
assert.throws(() => match.bot({ room: match.room, choice: '/forfeit' }));
match.dispose();
console.log('Private team, request isolation and command restrictions passed.');
