import type { JSX } from 'preact';
import { formatRatioTimes, formatTimes } from '../../shared/format';
import type { Grade } from '../../shared/grades';
import { pairingGradesAgainst } from '../../shared/grades';
import {
  addedCoverage,
  attackGroups,
  defences,
  matchups,
  possibleAttacks,
  ratioGroups,
} from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import type { Type } from '../../shared/types';
import { isTypeName } from '../../shared/types';
import { MatchingPokemon } from '../components/MatchingPokemon';
import { MatchupGrid } from '../components/MatchupGrid';
import { MatchupNote } from '../components/MatchupNote';
import { MemberAttacks } from '../components/MemberAttacks';
import { MemberChoice } from '../components/MemberChoice';
import { PokemonPicker } from '../components/PokemonPicker';
import { Prompt, ResultRow, Section } from '../components/Results';
import { TeamPicks } from '../components/TeamPicks';
import { TypeChip } from '../components/TypeChip';
import { TypePlate } from '../components/TypePlate';
import { Toggle } from '../components/Toggle';
import type { AttackTrialState } from '../state/attack-trials';
import { useAttackTrials, withTrial } from '../state/attack-trials';
import type { PokemonView } from '../state/picks';
import {
  attackLookup,
  cutoffs,
  opponentPick,
  pickPokemon,
  pickToOpponent,
  pickToPokemon,
  pokemonMember,
  pokemonPick,
  pokemonView,
  team,
} from '../state/picks';
import styles from './PokemonPage.module.css';
import ui from './pages.module.css';

/** A part of the results, which is a column of its own on wide windows. */
const PART = `${ui.part} ${ui.column}`;

interface DefencesProps {
  readonly pokemon: Pokemon;
  readonly title?: string;
}

function Defences({ pokemon, title = 'Defences' }: DefencesProps): JSX.Element {
  return (
    <Section title={title}>
      {defences(pokemon).map(({ value, types }) => {
        const label = value === 0 ? 'No damage' : `${formatTimes(value)} damage`;
        return <ResultRow key={value} label={label} listLabel={label} types={types} />;
      })}
    </Section>
  );
}

function Matchups({ pokemon }: { readonly pokemon: Pokemon }): JSX.Element {
  const { good, bad } = matchups(pokemon, cutoffs.value);
  return (
    <Section title="Matchups">
      <ResultRow label="Good against" listLabel="Good against" types={good} />
      <ResultRow label="Bad against" listLabel="Bad against" types={bad} />
    </Section>
  );
}

function AttacksToAdd({ pokemon }: { readonly pokemon: Pokemon }): JSX.Element {
  const added = addedCoverage(pokemon, cutoffs.value);
  return (
    <Section title="Attack types worth adding">
      {added.length === 0 ? (
        <p>No other attack type adds a good matchup at these cutoffs.</p>
      ) : (
        added.map(({ attack, targets }) => (
          <ResultRow
            key={attack.name}
            label={<TypeChip type={attack} />}
            listLabel={`${attack.label} adds`}
            types={targets}
          />
        ))
      )}
    </Section>
  );
}

/** The attack being looked up, if this Pokémon could have it. */
function chosenAttack(pokemon: Pokemon): Type | undefined {
  return possibleAttacks(pokemon).find(({ name }) => name === attackLookup.value.attack);
}

function AttackResults({ pokemon }: { readonly pokemon: Pokemon }): JSX.Element | null {
  const { countEnemy } = attackLookup.value;
  const attack = chosenAttack(pokemon);
  if (!attack) return null;
  const groups = countEnemy
    ? ratioGroups(pokemon, [attack])
    : attackGroups(pokemon, [attack]);
  return (
    <>
      {groups.map(({ value, types }) => {
        const label = countEnemy ? formatRatioTimes(value) : formatTimes(value ?? 0);
        return (
          <ResultRow
            key={label}
            label={label}
            listLabel={`Attack result ${label}`}
            types={types}
          />
        );
      })}
    </>
  );
}

function OneAttack({ pokemon }: { readonly pokemon: Pokemon }): JSX.Element {
  const { attack, countEnemy } = attackLookup.value;
  return (
    <Section title="One attack type">
      <div class={ui.controls}>
        <label class={ui.field}>
          Attack type
          <select
            value={chosenAttack(pokemon)?.name ?? ''}
            onChange={(event) => {
              const { value } = event.currentTarget;
              attackLookup.value = { countEnemy, attack: isTypeName(value) ? value : null };
            }}
          >
            <option value="">Choose a type</option>
            {possibleAttacks(pokemon).map(({ name, label }) => (
              <option key={name} value={name}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label class={ui.check}>
          <input
            type="checkbox"
            checked={countEnemy}
            onChange={(event) => {
              attackLookup.value = { attack, countEnemy: event.currentTarget.checked };
            }}
          />
          Count the enemy&apos;s attacks
        </label>
      </div>
      <AttackResults pokemon={pokemon} />
    </Section>
  );
}

/** Good and bad single types to use against an opponent. */
function Choices({ opponent }: { readonly opponent: Pokemon }): JSX.Element {
  const singles = pairingGradesAgainst(opponent, cutoffs.value).filter(
    ({ pairing }) => pairing.type2 === undefined,
  );
  const typesGraded = (...grades: readonly Grade[]): readonly Type[] =>
    singles.filter(({ grade }) => grades.includes(grade)).map(({ pairing }) => pairing.type1);
  return (
    <Section title="What to use">
      <ResultRow
        label="Good choices"
        listLabel="Good choices"
        types={typesGraded('very-good', 'good')}
      />
      <ResultRow
        label="Bad choices"
        listLabel="Bad choices"
        types={typesGraded('bad', 'very-bad')}
      />
    </Section>
  );
}

function OwnView({ trialState }: { readonly trialState: AttackTrialState }): JSX.Element {
  const shown = pokemonMember.value;
  const member = shown === 'custom' ? undefined : team.value[shown];
  const pick = member ? withTrial(member, trialState.trials) : pokemonPick.value;
  const pokemon = pickToPokemon(pick);
  return (
    <div class={`${ui.split} ${ui.columns}`}>
      <div class={`${styles.own} ${ui.column}`}>
        <TypePlate pick={pick} />
        <MemberChoice
          label="Show"
          chosen={shown}
          onChoose={(choice) => {
            pokemonMember.value = choice;
          }}
        />
        {member ? (
          <MemberAttacks member={member} state={trialState} />
        ) : (
          <PokemonPicker
            label="Your Pokémon"
            showPlate={false}
            pick={pick}
            onChange={(next) => {
              pokemonPick.value = next;
            }}
          />
        )}
      </div>
      <div class={`${ui.results} ${ui.spread}`}>
        {pokemon ? (
          <>
            <div class={PART}>
              <Section title="Coverage">
                <MatchupGrid pokemon={pokemon} />
                <MatchupNote />
              </Section>
            </div>
            <div class={PART}>
              <Matchups pokemon={pokemon} />
              <Defences pokemon={pokemon} />
              <AttacksToAdd pokemon={pokemon} />
              <OneAttack pokemon={pokemon} />
              <MatchingPokemon
                pick={pick}
                onChoose={(entry) => {
                  pokemonPick.value = pickPokemon(entry);
                  pokemonMember.value = 'custom';
                }}
              />
            </div>
          </>
        ) : (
          <div class={PART}>
            <Prompt>Pick a type to see its matchups</Prompt>
          </div>
        )}
      </div>
    </div>
  );
}

function OpponentView(): JSX.Element {
  const opponent = pickToOpponent(opponentPick.value);
  return (
    <div class={`${ui.split} ${ui.columns}`}>
      <div class={ui.column}>
        <PokemonPicker
          label="Opponent"
          kind="opponent"
          pick={opponentPick.value}
          onChange={(pick) => {
            opponentPick.value = pick;
          }}
        />
      </div>
      <div class={`${ui.results} ${ui.spread}`}>
        {opponent ? (
          <>
            <div class={PART}>
              <Section title="Your options">
                <MatchupGrid pokemon={opponent} opponent />
                <MatchupNote />
              </Section>
            </div>
            <div class={PART}>
              <TeamPicks opponent={opponent} />
              <Choices opponent={opponent} />
              <Defences pokemon={opponent} title="Damage it takes" />
              <MatchingPokemon
                pick={opponentPick.value}
                onChoose={(entry) => {
                  opponentPick.value = pickPokemon(entry);
                }}
              />
            </div>
          </>
        ) : (
          <div class={PART}>
            <Prompt>Pick a type to see what to use against it</Prompt>
          </div>
        )}
      </div>
    </div>
  );
}

const VIEWS: readonly { readonly value: PokemonView; readonly label: string }[] = [
  { value: 'own', label: 'My Pokémon' },
  { value: 'opponent', label: 'Opponent' },
];

export function PokemonPage(): JSX.Element {
  // Held here so that looking at an opponent and coming back keeps them.
  const trialState = useAttackTrials();
  return (
    <div class={ui.workspace}>
      <h1>Pokémon</h1>
      <div class={styles.views}>
        <Toggle
          label="View"
          options={VIEWS}
          chosen={pokemonView.value}
          onChoose={(view) => {
            pokemonView.value = view;
          }}
        />
      </div>
      {pokemonView.value === 'opponent' ? <OpponentView /> : <OwnView trialState={trialState} />}
    </div>
  );
}
