import { rankTeam } from '../../shared/battle';
import type { Grade } from '../../shared/grades';
import { gradeOf } from '../../shared/grades';
import type { Ratio } from '../../shared/matchups';
import { attackMultiplier } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { MAX_ATTACKS } from '../../shared/pokemon';
import type { Type } from '../../shared/types';
import { attackDetails } from '../pokedex/attacks';
import type { Pick, TeamMember } from './picks';
import { chart, currentPick, cutoffs, pickToOpponent, team } from './picks';
import { gameAttacks, withRealAttacks } from './pick-attacks';
import { countsByType, isBeyond, strengthOf } from './real-attacks';
import { scoredTeam } from './team-coverage';

/** An attack and how well it works on the other side. */
export interface Hit {
  readonly type: Type;
  /** Null when only its type is known. */
  readonly name: string | null;
  readonly multiplier: number;
}

export interface BattleRow {
  /** Its place in the team. */
  readonly index: number;
  readonly label: string;
  readonly member: TeamMember;
  readonly pokemon: Pokemon;
  readonly ratio: Ratio;
  readonly grade: Grade;
  /** What its attacks do, best first. */
  readonly deals: readonly Hit[];
  /** The worst that the opponent does to it, as far as is known; empty when that is nothing. */
  readonly takes: readonly Hit[];
  /** Worse attacks that the opponent could have learned. */
  readonly mightTake: readonly Hit[];
}

/** Who you are up against: it has attacks of its own types, and those it has shown. Null when it has no type. */
export function opponentOf(pick: Pick): Pokemon | null {
  const opponent = pickToOpponent(pick);
  const { pick: current } = currentPick(pick);
  // No others are left to guess.
  if (!opponent || (current.moveset?.length ?? 0) < MAX_ATTACKS) return opponent;
  return { ...opponent, attacks: current.attacks.flatMap((name) => chart.value.find(name) ?? []) };
}

interface Known extends Omit<Hit, 'multiplier'> {
  readonly strength: number;
}

function toHits(attacks: readonly Known[], source: Pokemon, target: Pokemon): readonly Hit[] {
  return attacks
    .map((attack) => ({ ...attack, multiplier: attackMultiplier(attack.type, source, target) }))
    .toSorted((a, b) => b.multiplier - a.multiplier || b.strength - a.strength)
    .map(({ type, name, multiplier }) => ({ type, name, multiplier }));
}

/** By name where that is known, and for the other types of attack that it goes by just those. */
function knownAttacks(pick: Pick, pokemon: Pokemon): readonly Known[] {
  const details = gameAttacks.value && pick.species !== undefined ? attackDetails(gameAttacks.value, pick.species) : null;
  const all = new Map(
    details?.sections.flatMap(({ attacks }) => attacks.map(({ attack }) => [attack.name, attack] as const)),
  );
  const named = (currentPick(pick).pick.moveset ?? []).flatMap((move): readonly Known[] => {
    const type = move.uncounted ? undefined : chart.value.find(move.type);
    if (!type) return [];
    const attack = move.name === null ? undefined : all.get(move.name);
    return [{ type, name: move.name, strength: attack && details ? strengthOf(attack, details) : 0 }];
  });
  const others = pokemon.attacks.filter((type) => !named.some((one) => one.type === type));
  return [...named, ...others.map((type) => ({ type, name: null, strength: 0 }))];
}

/** What a real opponent could have learned by leveling up, of which it may have shown some. */
function possibleAttacks(pick: Pick): readonly Known[] {
  const { species, moveset = [] } = currentPick(pick).pick;
  const details = gameAttacks.value && species !== undefined ? attackDetails(gameAttacks.value, species) : null;
  if (!details || moveset.length >= MAX_ATTACKS) return [];
  const learned = details.sections.flatMap(({ attacks }) =>
    attacks.filter(({ attack, level }) => level !== null && !isBeyond(level) && countsByType(attack)),
  );
  const byName = new Map(learned.map(({ attack }) => [attack.name, attack]));
  return [...byName.values()].flatMap((attack) => {
    const type = attack.type === null ? undefined : chart.value.find(attack.type);
    return type ? [{ type, name: attack.name, strength: strengthOf(attack, details) }] : [];
  });
}

/** Only the most effective. */
function worstOf(hits: readonly Hit[]): readonly Hit[] {
  return hits.filter(({ multiplier }) => multiplier > 0 && multiplier === hits[0]?.multiplier);
}

/** More than an ordinary attack does. */
const WORRYING = 1.5;

/** The team against an opponent, the best to send out first. */
export function battleRows(opponentPick: Pick, opponent: Pokemon): readonly BattleRow[] {
  const members = scoredTeam(team.value);
  const known = knownAttacks(opponentPick, opponent);
  const possible = possibleAttacks(opponentPick);
  return rankTeam(
    members.map(({ pokemon }) => pokemon),
    opponent,
  ).flatMap(({ memberIndex, summary }) => {
    const scored = members[memberIndex];
    const member = scored && team.value[scored.index];
    if (!member) return [];
    const { pokemon } = scored;
    const worst = summary.scariestUsed.multiplier;
    const worse = toHits(possible, opponent, pokemon).filter(
      ({ multiplier }) => multiplier > Math.max(worst, WORRYING),
    );
    return [
      {
        ...scored,
        member,
        ratio: summary.usedEdge,
        grade: gradeOf(summary.usedEdge, cutoffs.value),
        deals: toHits(knownAttacks(withRealAttacks(member), pokemon), pokemon, opponent),
        takes: worstOf(toHits(known, opponent, pokemon)),
        mightTake: worstOf(worse).slice(0, 2),
      },
    ];
  });
}
