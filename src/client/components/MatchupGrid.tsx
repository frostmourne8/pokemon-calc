import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Grade } from '../../shared/grades';
import { pairingGrades, pairingGradesAgainst } from '../../shared/grades';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { cutoffs } from '../state/picks';
import { describeMatchup, GRADE_NAMES } from '../grade-text';
import { TypeGrid } from './TypeGrid';
import styles from './TypeGrid.module.css';

const GRADE_CLASSES: Readonly<Record<Grade, string | undefined>> = {
  'very-good': styles.veryGood,
  good: styles.good,
  neutral: styles.neutral,
  bad: styles.bad,
  'very-bad': styles.veryBad,
};

/** Tell the extremes from the milder grade of the same colour. */
type Emojis = Readonly<Partial<Record<Grade, string>>>;
/** What your Pokémon does to an enemy, or has done to it. */
const OWN_EMOJIS: Emojis = { 'very-good': '💥', 'very-bad': '💀' };
/** How strong or weak a choice is against an opponent. */
const OPPONENT_EMOJIS: Emojis = { 'very-good': '💪', 'very-bad': '🥀' };

interface MatchupGridProps {
  readonly pokemon: Pokemon;
  /**
   * `pokemon` is the opponent, and the squares are what you could use against it. Good is good for
   * you either way.
   */
  readonly opponent?: boolean;
}

/** One Pokémon and every type combination, coloured good or bad for you, with extremes marked. */
export function MatchupGrid({ pokemon, opponent = false }: MatchupGridProps): JSX.Element {
  const currentCutoffs = cutoffs.value;
  const squares = useMemo(
    () => {
      const grades = opponent ? pairingGradesAgainst : pairingGrades;
      const emojis = opponent ? OPPONENT_EMOJIS : OWN_EMOJIS;
      return grades(pokemon, currentCutoffs).map(({ pairing, ratio, grade }) => ({
        types: pokemonTypes(pairing),
        summary: GRADE_NAMES[grade],
        details: describeMatchup(grade, ratio),
        className: GRADE_CLASSES[grade],
        text: emojis[grade] ?? '',
      }));
    },
    [pokemon, opponent, currentCutoffs],
  );
  return (
    <div class={opponent ? `${styles.coverage} ${styles.choices}` : styles.coverage}>
      <p>
        {opponent
          ? 'Every type combination you could use, attacking with its own types. Green is good for you.'
          : 'Good and bad matchups with every type combination, using the cutoffs below.'}
      </p>
      <TypeGrid squares={squares} prompt="Choose a square for details." />
    </div>
  );
}
