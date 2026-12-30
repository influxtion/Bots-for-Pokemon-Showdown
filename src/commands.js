import { Dex } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';

// Lookup results contain text only. Nothing from the chat parser goes to a server.
const stats = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];
const types = Dex.types.names().filter(name => name !== 'Stellar');
const result = (title, ...lines) => ({ title, lines: lines.filter(Boolean) });
const usage = example => result('Try ' + example);
const typeOf = name => Dex.types.get(name);
function defender(input) {
  const species = Dex.species.get(input);
  if (species.exists) return { name: species.name, types: species.types };
  const names = input.split(/\s*[,/]\s*|\s+/).map(typeOf);
  if (!names.length || names.length > 2 || names.some(t => !t.exists)) return null;
  const list = [...new Set(names.map(t => t.name))];
  return { name: list.join('/'), types: list };
}
function multiplier(type, target) {
  return Dex.getImmunity(type, target) ? 2 ** Dex.getEffectiveness(type, target) : 0;
}
function matchups(target, label) {
  const rows = types.map(t => [t, multiplier(t, target)]);
  const title = label === target.join('/') ? 'Defending type · ' + label : label + ' · ' + target.join('/');
  return result(title, ...[4, 2, 0.5, 0.25, 0].map(n => {
    const hits = rows.filter(([, value]) => value === n).map(([name]) => name);
    return hits.length && n + '×  ' + hits.join(', ');
  }));
}
function lookup(query, full) {
  const mon = Dex.species.get(query);
  if (mon.exists) {
    const spread = Object.values(mon.baseStats).map((n, i) => stats[i] + ' ' + n).join(' / ');
    return result(mon.name + ' · ' + mon.types.join('/') + ' · ' + mon.tier,
      Object.values(mon.abilities).join(' / '), spread + ' · BST ' + mon.bst,
      full && ('Gen ' + mon.gen + ' · ' + mon.heightm + ' m · ' + mon.weightkg + ' kg'));
  }
  const move = Dex.moves.get(query);
  if (move.exists) return result(move.name + ' · ' + move.type + ' · ' + move.category,
    'Power ' + (move.basePower || '—') + ' · Accuracy ' +
    (move.accuracy === true ? '—' : move.accuracy + '%') + ' · PP ' + move.pp + ' · Priority ' + move.priority,
    full ? move.desc : move.shortDesc || move.desc);
  for (const dex of [Dex.items, Dex.abilities]) {
    const entry = dex.get(query);
    if (entry.exists) return result(entry.name + ' · ' + entry.effectType,
      full ? entry.desc : entry.shortDesc || entry.desc);
  }
  const type = typeOf(query);
  if (type.exists) return matchups([type.name], 'Defending type');
  return result('No data found for “' + query + '”.');
}
let randomSets;
export function lookupCommand(cmd, target) {
  switch (cmd) {
    case 'dt': case 'data': case 'dex': case 'stats': case 'details':
      return target ? lookup(target, cmd === 'dt' || cmd === 'details') : usage('/dt Garchomp');
    case 'weak': case 'weakness': case 'weaknesses': case 'resist': {
      const def = defender(target);
      return def ? matchups(def.types, def.name) : usage('/weak Garchomp or /weak Water/Flying');
    }
    case 'coverage': case 'cover': {
      const attacks = target.split(/\s*,\s*/).map(name => {
        const move = Dex.moves.get(name);
        return move.exists ? move.type : typeOf(name).name;
      });
      if (attacks.length > 4 || attacks.some(type => !types.includes(type))) return usage('/coverage Ice, Ground');
      const best = types.map(type => Math.max(...attacks.map(attack => multiplier(attack, [type]))));
      return result('Single-type coverage · ' + attacks.join(' / '),
        ...[2, 1, 0.5, 0].map(n => {
          const hits = types.filter((_, index) => best[index] === n);
          return hits.length && n + '×  ' + hits.join(', ');
        }));
    }
    case 'eff': case 'effectiveness': case 'effective': case 'type': {
      const [, source, rest] = target.match(/^(.+?)(?:\s*,\s*|\s+vs\.?\s+)(.+)$/i) || [];
      if (!rest) return usage('/eff Ice Beam, Garchomp');
      const def = defender(rest);
      const move = Dex.moves.get(source);
      const type = move.exists ? move.type : typeOf(source).name;
      if (!def || !types.includes(type)) return usage('/eff Ice, Dragon/Ground');
      const n = multiplier(type, def.types);
      return result((move.exists ? move.name : type) + ' → ' + def.name + ' · ' + n + '×',
        'Base type matchup only. Abilities, special move effects and field conditions can change it.');
    }
    case 'learn': case 'learnset': case 'canlearn': {
      const [name, ...moves] = target.split(/\s*,\s*/);
      const mon = Dex.species.get(name);
      if (!mon.exists || !moves.length || moves.length > 6) return usage('/learn Garchomp, Earthquake');
      const pool = Dex.species.getMovePool(mon);
      return result(mon.name + ' · Gen 9 movepool', ...moves.map(name => {
        const move = Dex.moves.get(name);
        return !move.exists ? 'Unknown move: ' + name :
          move.name + (pool.has(move.id) ? ' — Yes' : ' — No');
      }));
    }
    case 'randbats': case 'randombattle': case 'randombattles': case 'rands': case 'randbat': {
      const mon = Dex.species.get(target);
      if (!mon.exists) return usage('/randbats Garchomp');
      randomSets ??= TeamGenerators.getTeamGenerator('gen9randombattle').randomSets;
      const entry = randomSets[mon.id];
      if (!entry?.sets) return result('No Gen 9 Random Battle sets for ' + mon.name + '.');
      return result(mon.name + ' · Possible sets' + (entry.level ? ' · L' + entry.level : ''),
        ...entry.sets.map(s => s.role + ' — ' + s.movepool.join(', ') +
          (s.teraTypes?.length ? ' · Tera ' + s.teraTypes.join('/') : '')));
    }
    case 'roll': case 'dice': {
      const n = Number(target || '100');
      if (!Number.isSafeInteger(n) || n < 1 || n > 1000000) return usage('/roll 100');
      return result('Rolled ' + (1 + Math.floor(Math.random() * n)) + ' out of ' + n);
    }
    case 'help': case 'commands': case 'h':
      return result('Private battle commands',
        '/dt Garchomp · /data Leftovers · /weak Water/Flying',
        '/eff Ice Beam, Garchomp · /coverage Ice, Ground',
        '/learn Garchomp, Spikes · /randbats Garchomp',
        '/move 1 · /move 1 tera · /switch 2 · /team 3 · /undo · /forfeit',
        '/calc · /roll 100 · /bug · /clear · /help',
        'Chat stays in this battle. Bots do not reply. Type-based results ignore abilities and field effects.');
    default:
      return result('Command unavailable in practice. Type /help for the supported commands.');
  }
}
