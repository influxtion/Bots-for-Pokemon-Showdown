export { lookupCommand } from './commands.js';
import { Battle, Teams, TeamValidator, extractChannelMessages, Dex } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';
import { LocalBot } from './simple-bots.cjs';
Teams.setGeneratorFactory(TeamGenerators);

export function rosterIcons(text) {
  const sets = Teams.import(text);
  if (!sets?.length || sets.length > 6) return [];
  return sets.map((set) => {
    const species = Dex.species.get(set.species);
    const female =
      set.gender === 'F' && ['unfezant', 'frillish', 'jellicent', 'meowstic', 'pyroar'].includes(species.id);
    return { name: species.name, id: species.id + (female ? 'f' : ''), num: species.num };
  });
}

export function unpack(packed) {
  const team = Teams.unpack(packed);
  if (!team?.length) throw Error('Cannot read the team. Paste its Showdown export instead.');
  return Teams.export(team);
}

export function checkTeam(text, format, label) {
  function invalid(reason) {
    throw Error(label + ' — ' + reason);
  }
  if (!text.trim()) invalid('Choose a team or paste a Showdown export.');
  if (text.length > 8192 || /[|\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))
    invalid('Use a Showdown text export up to 8,192 characters.');
  let sets;
  try {
    sets = Teams.import(text.replace(/\r\n?/g, '\n'));
  } catch {}
  if (!sets?.length || sets.length > 6) invalid('A team needs one to six Pokémon.');
  const problems = TeamValidator.get(format).validateTeam(sets);
  if (problems?.length) invalid(problems[0]);
  const packed = Teams.pack(sets);
  const exported = Teams.export(sets);
  if (!packed || /[\r\n]/.test(packed) || packed.length > 8192 || exported.length > 8192)
    invalid('Team is too long.');
  return { packed, exported };
}

export function localSeat(kind, choose) {
  const { Moves: moves, Pokedex: species, TypeChart: typechart } = Dex.data;
  const bot = new LocalBot({ kind, data: { moves, species, typechart } });
  bot.on('choice', choose);
  return bot;
}

// Use only the simulator's player channels. Never pass the full log, the
// omniscient channel or the human's private request to an inference worker.
export class Match {
  constructor({ format, trainer, teams, human, opponent, onEnd, onState }) {
    Object.assign(this, { format, trainer, teams, human, opponent, onEnd, onState });
    this.room = 'battle-' + format + '-' + Date.now();
    this.rqid = 0;
    this.requests = {};
    this.closed = false;
  }
  start() {
    const { trainer, format, teams } = this;
    this.game = new Battle({ formatid: format, send: (kind, data) => this.message(kind, data) });
    this.seat('p1', '|init|battle\n|title|Player vs. ' + trainer.name);
    this.seat('p2', '|init|battle\n|title|Player vs. ' + (trainer.account || trainer.name));
    this.game.setPlayer('p1', { name: 'Player', avatar: '1', team: teams?.player.packed });
    this.game.setPlayer('p2', { name: trainer.name, avatar: trainer.avatar, team: teams?.bot.packed });
    this.game.sendUpdates();
  }
  seat(slot, frame) {
    if (slot === 'p1') this.human(this.room, frame);
    else this.opponent('>' + this.room + '\n' + frame);
  }
  message(kind, data) {
    if (this.closed) return;
    const { name, account } = this.trainer;
    if (kind === 'sideupdate') {
      const slot = data.slice(0, 2);
      let frame = data.slice(3);
      if (frame.startsWith('|request|')) {
        const request = JSON.parse(frame.slice(9));
        if (slot === 'p2' && account && request.side) request.side.name = account;
        request.rqid = ++this.rqid;
        this.requests[slot] = request.wait ? 0 : request.rqid;
        frame = '|request|' + JSON.stringify(request);
        this.onState(this.requests);
      }
      this.seat(slot, frame);
    }
    if (kind === 'update') {
      const channels = extractChannelMessages(data.join('\n'), [1, 2]);
      this.seat('p1', channels[1].join('\n'));
      const log = channels[2].map((line) => {
        if (!account) return line;
        if (line.startsWith('|player|p2|' + name + '|'))
          return line.replace('|' + name + '|', '|' + account + '|');
        if (line === '|win|' + name) return '|win|' + account;
        return line;
      });
      // The desktop server flushes the room header separately. Foul Play
      // expects its first player announcement at the start of a frame.
      const player = log.findIndex((line) => line.startsWith('|player|p1|'));
      if (player > 0) this.seat('p2', log.splice(0, player).join('\n'));
      this.seat('p2', log.join('\n'));
    }
    if (kind === 'end') {
      this.closed = true;
      this.onEnd(this.game.winner);
    }
  }
  input(command) {
    const [room, choice, rqid] = command.split('|');
    if (room !== this.room || this.closed) return;
    if (choice === '/forfeit') return this.forfeit();
    if (
      !/^\/(?:choose (?:move [a-z0-9]+(?: terastallize)?|switch [1-6]|default)|team [1-6,]{1,11}|switch [1-6]|undo)$/i.test(
        choice,
      )
    )
      return;
    this.play('p1', choice, rqid);
  }
  bot({ room, choice, rqid }) {
    if (room !== this.room || this.closed) return;
    if (
      !/^\/(?:choose move [a-z0-9]{1,40}(?: terastallize)?|switch [1-6]|team [1-6]{1,6}|choose switch [1-6]|choose default)$/.test(
        choice,
      )
    )
      throw Error('Unexpected bot choice.');
    this.play('p2', choice, rqid);
  }
  play(slot, choice, rqid) {
    if (!this.requests[slot] || (rqid && Number(rqid) !== this.requests[slot])) return;
    if (choice === '/undo') this.game.undoChoice(slot);
    else this.game.choose(slot, choice.replace(/^\/(?:choose )?/, ''));
    this.game.sendUpdates();
  }
  forfeit() {
    if (this.closed) return;
    this.game.add('message', 'Player forfeited.');
    this.game.win('p2');
    this.game.sendUpdates();
  }
  dispose() {
    this.closed = true;
    this.game?.destroy();
  }
}
