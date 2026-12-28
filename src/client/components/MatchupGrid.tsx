import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Grade } from '../../shared/grades';
import { pairingGrades, pairingGradesAgainst } from '../../shared/grades';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { common, cutoffs, game, pairings } from '../state/picks';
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
  const chosen = useSignal<string | null>(null);
  const currentCutoffs = cutoffs.value;
  const currentPairings = pairings.value;
  const currentCommon = common.value;
  const squares = useMemo(
    () => {
      const grades = opponent ? pairingGradesAgainst : pairingGrades;
      const emojis = opponent ? OPPONENT_EMOJIS : OWN_EMOJIS;
      return grades(pokemon, currentCutoffs, currentPairings).map(({ pairing, ratio, grade }) => ({
        types: pokemonTypes(pairing),
        common: currentCommon.has(pairing),
        summary: GRADE_NAMES[grade],
        details: describeMatchup(grade, ratio),
        className: GRADE_CLASSES[grade],
        text: emojis[grade] ?? '',
      }));
    },
    [pokemon, opponent, currentCutoffs, currentPairings, currentCommon],
  );
  return (
    <div class={opponent ? `${styles.coverage} ${styles.choices}` : styles.coverage}>
      <p>
        {opponent
          ? `Every type combination in ${game.value.name}, attacking with its own types. Green is good for you. Common ones are outlined.`
          : `Good and bad matchups with every type combination in ${game.value.name}, using the cutoffs at the top of the page. Common ones are outlined.`}
      </p>
      <TypeGrid squares={squares} chosen={chosen} prompt="Choose a square for details." />
    </div>
  );
}
