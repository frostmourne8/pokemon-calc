import type { JSX } from 'preact';
import { gameWithoutIt } from '../../shared/games';
import { toType } from '../../shared/types';
import type { DexEntry } from '../pokedex/pokedex';
import { nameOfPokemon, pokedexFor } from '../pokedex/pokedex';
import { game } from '../state/picks';
import { ResultName, SearchBox } from './SearchBox';
import { Sprite } from './Sprite';
import { TypeChip } from './TypeChip';

const ART_SIZE = 40;

interface PokemonSearchProps {
  /** The real Pokémon chosen now, if any. */
  readonly species: number | undefined;
  readonly onChoose: (entry: DexEntry) => void;
}

/** Finds a real Pokémon by name. Shows the chosen one's name while nothing is being typed. */
export function PokemonSearch({ species, onChoose }: PokemonSearchProps): JSX.Element {
  return (
    <SearchBox
      label="Search by name"
      listLabel="Pokémon found"
      placeholder="Such as Pikachu"
      items={pokedexFor(game.value)}
      chosen={species === undefined ? '' : (nameOfPokemon(species) ?? '')}
      picture={species === undefined ? null : <Sprite id={species} size={ART_SIZE} />}
      none={`No Pokémon in ${gameWithoutIt(game.value)} has that in its name.`}
      renderResult={({ id, name, types }) => (
        <>
          <Sprite id={id} size={ART_SIZE} />
          <ResultName>{name}</ResultName>
          {types.map((type) => (
            <TypeChip key={type} type={toType(type)} />
          ))}
        </>
      )}
      onChoose={onChoose}
    />
  );
}
