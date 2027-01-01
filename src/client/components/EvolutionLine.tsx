import type { JSX } from 'preact';
import { chartFor } from '../../shared/types';
import type { DexEntry } from '../pokedex/pokedex';
import { pokedexFor } from '../pokedex/pokedex';
import { game } from '../state/picks';
import styles from './EvolutionLine.module.css';
import { HardToGetMarks } from './HardToGet';
import { MemberRow } from './PokemonFamilies';

interface EvolutionLineProps {
  readonly entry: DexEntry;
  readonly onChoose: (entry: DexEntry) => void;
}

/** The whole evolution line that a Pokémon is in, to go to the others. Nothing for one that is alone. */
export function EvolutionLine({ entry, onChoose }: EvolutionLineProps): JSX.Element | null {
  const line = pokedexFor(game.value).filter(({ family }) => family === entry.family);
  if (line.length < 2) return null;
  const chart = chartFor(game.value.generation);
  return (
    <div class={styles.line} role="group" aria-label="Evolutions">
      <MemberRow
        members={line.map((one) => ({
          id: one.id,
          name: one.name,
          types: one.types.flatMap((type) => chart.find(type) ?? []),
          stage: one.stage,
          label: `Show ${one.name}${one.level === null ? '' : `, from level ${one.level}`}`,
          corner: one.level === null ? undefined : `Lv. ${one.level}`,
          marks: <HardToGetMarks reasons={one.hardToGet} />,
          chosen: one.id === entry.id,
          onChoose: () => {
            // It may be someone on the team, who would be swapped for a new one.
            if (one.id !== entry.id) onChoose(one);
          },
        }))}
      />
    </div>
  );
}
