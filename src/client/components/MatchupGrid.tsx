import type { Signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Grade } from '../../shared/grades';
import { pairingGrades } from '../../shared/grades';
import type { Lean } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { pairingsFor } from '../pokedex/pokedex';
import { common, chosenMaxLevel, cutoffs, game, pairings } from '../state/picks';
import { describeMatchup, explainWeakness, GRADE_NAMES, leanSuffix } from '../grade-text';
import { Help } from './Help';
import { LeanMark, LeanNote } from './LeanMark';
import { MatchupNote, WeakNote } from './MatchupNote';
import { TypeGrid } from './TypeGrid';
import styles from './TypeGrid.module.css';

const GRADE_CLASSES: Readonly<Record<Grade, string | undefined>> = {
  'very-good': styles.veryGood,
  good: styles.good,
  weak: styles.weak,
  neutral: styles.neutral,
  bad: styles.bad,
  'very-bad': styles.veryBad,
};

/** Two arrowheads, up or down, tell the extremes from the milder grade of the same colour. */
function Arrows({ down = false }: { readonly down?: boolean }): JSX.Element {
  return (
    <svg class={styles.arrows} viewBox="0 0 12 12" data-mark={down ? 'down' : 'up'} aria-hidden="true">
      <path d={down ? 'M2 2l4 3.5L10 2M2 6.5L6 10l4-3.5' : 'M2 5.5L6 2l4 3.5M2 10l4-3.5L10 10'} />
    </svg>
  );
}

/** Why a good one is good, and arrows on the extremes. */
function marksOf(grade: Grade, lean: Lean | null): JSX.Element | undefined {
  if (grade === 'very-bad') return <Arrows down />;
  if (lean === null) return undefined;
  return (
    <span class={styles.marks}>
      <LeanMark lean={lean} hidden />
      {grade === 'very-good' && <Arrows />}
    </span>
  );
}

interface MatchupGridProps {
  readonly pokemon: Pokemon;
  /** The `pairingKey` of the chosen square, or null. */
  readonly chosen: Signal<string | null>;
}

/** How to read the grid. */
export function MatchupHelp(): JSX.Element {
  const maxLevel = chosenMaxLevel.value;
  return (
    <Help about="coverage">
      <p>
        {`How it does against ${maxLevel === null ? `every type combination in ${game.value.name}` : `the type combinations you'd meet by level ${maxLevel}`}. Green is good and red is bad, by the cutoffs in the settings, and arrows mark the extremes.`}
      </p>
      <p>
        {`Common ones are outlined. ${maxLevel === null ? "Striped ones don't exist." : 'Faint ones come after that level, and green stripes never do.'}`}
      </p>
      <LeanNote />
      <WeakNote kind="good" />
      <p>Choose a square for details.</p>
      <MatchupNote />
    </Help>
  );
}

/** One Pokémon and every type combination, coloured good or bad for you, with extremes marked. */
export function MatchupGrid({ pokemon, chosen }: MatchupGridProps): JSX.Element {
  const currentCutoffs = cutoffs.value;
  const currentPairings = pairings.value;
  const currentCommon = common.value;
  const maxLevel = chosenMaxLevel.value;
  const squares = useMemo(
    () =>
      pairingGrades(pokemon, currentCutoffs, currentPairings).map(({ pairing, ratio, grade, weakness, lean }) => ({
        types: pokemonTypes(pairing),
        common: currentCommon.has(pairing),
        summary: `${GRADE_NAMES[grade]}${leanSuffix(lean)}`,
        details: weakness ? `Weakly good: ${explainWeakness(pokemon, weakness)}` : describeMatchup(grade, ratio, lean),
        className: GRADE_CLASSES[grade],
        text: marksOf(grade, lean),
      })),
    [pokemon, currentCutoffs, currentPairings, currentCommon],
  );
  const currentGame = game.value;
  const blanks = useMemo(() => {
    const met = new Set(currentPairings);
    const existing = new Set(pairingsFor(currentGame));
    return pairingGrades(pokemon, currentCutoffs)
      .filter(({ pairing }) => !met.has(pairing))
      .map(({ pairing, grade }) => {
        const types = pokemonTypes(pairing);
        // How it would go doesn't matter when it never comes up.
        return existing.has(pairing)
          ? {
              types,
              summary: `${GRADE_NAMES[grade]}, but you wouldn't meet these types by level ${maxLevel}`,
              className: GRADE_CLASSES[grade],
            }
          : {
              types,
              summary: `no Pokémon in ${currentGame.name} has these types`,
              className: styles.never,
            };
      });
  }, [pokemon, currentCutoffs, currentPairings, maxLevel, currentGame]);
  return (
    <div class={styles.coverage}>
      <TypeGrid squares={squares} blanks={blanks} chosen={chosen} maxLevel={maxLevel} />
    </div>
  );
}
