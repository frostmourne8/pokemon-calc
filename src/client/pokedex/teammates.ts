import type { Game } from '../../shared/games';
import type { Cutoffs } from '../../shared/matchups';
import { isGoodMatchup } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { MAX_ATTACKS, pokemonTypes } from '../../shared/pokemon';
import type { AttackUpgrade, GapFill, GapPriorities } from '../../shared/suggestions';
import { gapFinder, moreAttacks } from '../../shared/suggestions';
import { pairingCoverage } from '../../shared/team';
import type { Type, TypeName } from '../../shared/types';
import { chartFor } from '../../shared/types';
import type { Pick, SuggestionGoal } from '../state/picks';
import type { DexEntry } from './pokedex';
import { byLines, commonPairings, inFamilies, pairingsFor, pokedexFor } from './pokedex';

const MAX_FAMILIES = 30;

export interface Suggestion extends GapFill {
  readonly entry: DexEntry;
  /** As it would join the team, with the attacks that the numbers count. */
  readonly pick: Pick;
  readonly types: readonly Type[];
  /** Whether it covers more of the kind being filled. */
  readonly adds: boolean;
  /** Whether the user can use it, going by the `Limits`. */
  readonly available: boolean;
}

/** Squares that only this member covers now, and that someone new would cover too. */
export interface Taken {
  /** Its place in the team. */
  readonly index: number;
  readonly count: number;
}

/** A whole evolution line, of which at least the best adds something. */
export interface SuggestedLine {
  readonly members: readonly Suggestion[];
  readonly best: Suggestion;
  /** The common combinations that the best would newly cover, most widespread first. */
  readonly newCommons: readonly Pokemon[];
  /** How many combinations the best covers, whoever else does. */
  readonly covers: number;
  /** What the best would leave less unique, in team order; without those it takes nothing from. */
  readonly taken: readonly Taken[];
}

/** Attacks to offer someone on the team, best first: single ones, and the best set if it's more. */
export interface AttackLine {
  /** Its place in the team. */
  readonly index: number;
  readonly offers: readonly AttackUpgrade[];
}

/** A team member as it is in the chosen game. */
export interface ScoredMember {
  /** Its place in the team, which can have others that can't be scored. */
  readonly index: number;
  readonly pokemon: Pokemon;
  /** The attacks chosen for it besides its own types. */
  readonly extras: readonly Type[];
}

export interface SuggestOptions {
  readonly members: readonly ScoredMember[];
  readonly cutoffs: Cutoffs;
  readonly game: Game;
  readonly goal: SuggestionGoal;
  /** Only against what is met by this level; null for any. */
  readonly maxLevel: number | null;
  /** Only what covers this. */
  readonly required: Pokemon | undefined;
}

/** Where the attacks of suggested Pokémon come from. */
export interface AttackSource {
  /** Every type of attack that it can have. */
  readonly typesFor: (entry: DexEntry) => readonly TypeName[];
  /** The Pokémon with attacks of these types, and others in the slots that they leave. */
  readonly toPick: (entry: DexEntry, types: readonly TypeName[]) => Pick;
}

/** Which Pokémon count. The rest of their lines come along. */
export interface Limits {
  /** Only these; null for any. */
  readonly caught: ReadonlySet<number> | null;
  /** Only those known to be had by this level; null for any. */
  readonly maxLevel: number | null;
}

const NO_LIMITS: Limits = { caught: null, maxLevel: null };

export function isCaught({ id }: DexEntry, { caught }: Limits): boolean {
  return caught === null || caught.has(id);
}

export function isInLevel({ level }: DexEntry, { maxLevel }: Limits): boolean {
  return maxLevel === null || (level !== null && level <= maxLevel);
}

export interface Suggestions<Line> {
  /** Gaps of the kind being filled. */
  readonly gapCount: number;
  /** Whether anything covers the required combination, even if it adds nothing. */
  readonly canCover: boolean;
  /** Best first. */
  readonly lines: readonly Line[];
}

/**
 * Sorts those that cover the required combination first, then the one that does most for the goal; of
 * equals, the one that fills more overall.
 */
function byGoal(goal: SuggestionGoal): (a: GapFill, b: GapFill) => number {
  return (a, b) =>
    Number(b.coversRequired) - Number(a.coversRequired) ||
    (goal === 'common' ? b.common - a.common : 0) ||
    b.filled - a.filled;
}

function addsAny(fill: GapFill, goal: SuggestionGoal): boolean {
  return (goal === 'common' ? fill.common : fill.filled) > 0;
}

function prioritiesFor({ game, goal, maxLevel, required }: SuggestOptions): GapPriorities {
  return { common: commonPairings(game, maxLevel), commonFirst: goal === 'common', required };
}

function gapsIn({ members, cutoffs, game, maxLevel }: SuggestOptions): readonly Pokemon[] {
  return pairingCoverage(members.map(({ pokemon }) => pokemon), cutoffs, pairingsFor(game, maxLevel))
    .filter(({ memberIndexes }) => memberIndexes.length === 0)
    .map(({ pairing }) => pairing);
}

function countGaps(gaps: readonly Pokemon[], { game, goal, maxLevel }: SuggestOptions): number {
  if (goal === 'total') return gaps.length;
  const common = commonPairings(game, maxLevel);
  return gaps.filter((gap) => common.has(gap)).length;
}

function typeFinder({ game }: SuggestOptions): (names: readonly TypeName[]) => readonly Type[] {
  const chart = chartFor(game.generation);
  return (names) => names.flatMap((name) => chart.find(name) ?? []);
}

/** Works out what Pokémon would add with the best attacks for it that they can have. */
export function suggester(
  options: SuggestOptions,
  { typesFor, toPick }: AttackSource,
  limits: Limits = NO_LIMITS,
): (entry: DexEntry) => Suggestion {
  const toTypes = typeFinder(options);
  const fillGaps = gapFinder(gapsIn(options), options.cutoffs, prioritiesFor(options));
  return (entry) => {
    const types = toTypes(entry.types);
    const fill = fillGaps(types, toTypes(typesFor(entry)));
    const pick = toPick(entry, fill.attacks.map(({ name }) => name));
    const available = isCaught(entry, limits) && isInLevel(entry, limits);
    return { entry, pick, types, adds: addsAny(fill, options.goal), available, ...fill, attacks: toTypes(pick.attacks) };
  };
}

/** Real Pokémon that would cover the most of what the team doesn't, each with the best attacks for it that it can have. */
export function suggestTeammates(
  options: SuggestOptions,
  source: AttackSource,
  limits: Limits = NO_LIMITS,
): Suggestions<SuggestedLine> {
  const { members, cutoffs, game, goal, maxLevel } = options;
  const pairings = pairingsFor(game, maxLevel);
  const compare = byGoal(goal);
  const gaps = gapsIn(options);
  const suggest = suggester(options, source, limits);

  const common = commonPairings(game, maxLevel);
  const commonGaps = byLines(gaps.filter((gap) => common.has(gap)), game, maxLevel);
  const coveredBy = (
    { types: [type1, type2], attacks }: Suggestion,
    enemies: readonly Pokemon[],
  ): readonly Pokemon[] => {
    if (!type1) return [];
    const pokemon: Pokemon = { type1, ...(type2 && { type2 }), attacks };
    return enemies.filter((enemy) => isGoodMatchup(pokemon, enemy, cutoffs));
  };
  const coverage = pairingCoverage(members.map(({ pokemon }) => pokemon), cutoffs, pairings);
  const uniqueTo = members.map(({ index }, i) => ({
    index,
    enemies: coverage
      .filter(({ memberIndexes }) => memberIndexes.length === 1 && memberIndexes[0] === i)
      .map(({ pairing }) => pairing),
  }));
  const takenBy = (suggestion: Suggestion): readonly Taken[] =>
    uniqueTo
      .map(({ index, enemies }) => ({ index, count: coveredBy(suggestion, enemies).length }))
      .filter(({ count }) => count > 0);

  const covering = inFamilies(pokedexFor(game)).flatMap((entries) => {
    const suggestions = entries.map(suggest);
    const [best] = suggestions
      .filter(({ available }) => available)
      .sort((a, b) => compare(a, b) || b.entry.stage - a.entry.stage);
    if (!best?.coversRequired) return [];
    return [{ members: suggestions, best }];
  });
  return {
    gapCount: countGaps(gaps, options),
    canCover: covering.length > 0,
    lines: covering
      .filter(({ best }) => best.adds)
      .sort((a, b) => compare(a.best, b.best))
      .slice(0, MAX_FAMILIES)
      .map((line) => ({
        ...line,
        covers: coveredBy(line.best, pairings).length,
        newCommons: coveredBy(line.best, commonGaps),
        taken: takenBy(line.best),
      })),
  };
}

/** Attacks that would make those on the team cover more. Attacks chosen for them stay. */
export function suggestAttacks(options: SuggestOptions): Suggestions<AttackLine> {
  const { members, cutoffs, game, goal, maxLevel } = options;
  const compare = byGoal(goal);
  const { types: allTypes } = chartFor(game.generation);
  const team = members.map(({ pokemon }) => pokemon);
  const shared = { pairings: pairingsFor(game, maxLevel), cutoffs, ...prioritiesFor(options) };

  const covering = members.flatMap(({ index, pokemon, extras }, i): readonly AttackLine[] => {
    if (extras.length >= MAX_ATTACKS) return [];
    const choices = pokemon.learnable ?? allTypes;
    const ownTypes = choices.filter((type) => pokemonTypes(pokemon).includes(type));
    const singles = choices
      .filter((type) => !pokemon.attacks.includes(type))
      // If an own type has to make way for it, that is the one that matters less.
      .map((type) => moreAttacks(team, i, { ...shared, extras: [...extras, type], choices: ownTypes }));
    const best = moreAttacks(team, i, { ...shared, extras, choices });
    const offers = [...(best.added.length > 1 ? [best] : []), ...singles]
      .filter(({ coversRequired }) => coversRequired)
      .sort(compare);
    return offers.length > 0 ? [{ index, offers }] : [];
  });
  return {
    gapCount: countGaps(gapsIn(options), options),
    canCover: covering.length > 0,
    lines: covering
      .map(({ index, offers }) => ({ index, offers: offers.filter((offer) => addsAny(offer, goal)) }))
      .filter(({ offers }) => offers.length > 0)
      .sort((a, b) => {
        const [firstA] = a.offers;
        const [firstB] = b.offers;
        return firstA && firstB ? compare(firstA, firstB) : 0;
      }),
  };
}
