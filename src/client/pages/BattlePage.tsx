import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { battleSummary } from '../../shared/battle';
import { formatTimes } from '../../shared/format';
import type { AttackReport, Ratio } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { MemberAttacks } from '../components/MemberAttacks';
import { MemberChoice } from '../components/MemberChoice';
import { PokemonPicker } from '../components/PokemonPicker';
import { Prompt, ResultRow, Section } from '../components/Results';
import { TeamRanking } from '../components/TeamRanking';
import { TypePlate } from '../components/TypePlate';
import { useAttacks } from '../pokedex/use-attacks';
import type { AttackTrials } from '../state/attack-trials';
import { useAttackTrials, withTrial } from '../state/attack-trials';
import type { Pick, TeamMember } from '../state/picks';
import {
  battleLeft,
  battleMember,
  battleRight,
  EMPTY_PICK,
  game,
  pickToOpponent,
  team,
} from '../state/picks';
import { pickToPokemon } from '../state/pick-attacks';
import styles from './BattlePage.module.css';
import ui from './pages.module.css';

function edgeWording(edge: Ratio): string {
  if (edge === null) return 'Neither can damage the other';
  if (edge === 1) return 'Even';
  return edge > 1 ? 'You have the edge' : 'Opponent has the edge';
}

function edgeDetail(edge: Ratio): string | null {
  if (edge === null || edge === 1) return null;
  if (edge === Infinity) return "It can't damage you";
  return edge === 0 ? "You can't damage it" : formatTimes(edge);
}

function Edge({ title, edge }: { readonly title: string; readonly edge: Ratio }): JSX.Element {
  const detail = edgeDetail(edge);
  return (
    <Section title={title}>
      <p class={styles.edge}>
        <strong>{edgeWording(edge)}</strong>
        {detail !== null && <span>{detail}</span>}
      </p>
    </Section>
  );
}

interface AttacksProps {
  readonly title: string;
  readonly used: AttackReport;
  readonly any: AttackReport;
  /** Whether "any" is limited to what a real Pokémon can learn. */
  readonly learnt: boolean;
}

function Attacks({ title, used, any, learnt }: AttacksProps): JSX.Element {
  const rows = [
    { scope: 'used', heading: 'Used', report: used },
    { scope: 'any type', heading: learnt ? 'Any it can learn' : 'Any type', report: any },
  ];
  return (
    <Section title={title}>
      {rows.map(({ scope, heading, report }) => (
        <ResultRow
          key={scope}
          label={
            <>
              {heading} <strong class={styles.times}>{formatTimes(report.multiplier)}</strong>
            </>
          }
          listLabel={`${title}, ${scope}`}
          types={report.types}
        />
      ))}
    </Section>
  );
}

function BattleResults({
  left,
  right,
}: {
  readonly left: Pokemon;
  readonly right: Pokemon;
}): JSX.Element {
  const summary = battleSummary(left, right);
  const real = left.learnable !== undefined || right.learnable !== undefined;
  return (
    <div class={styles.results}>
      <div>
        <Edge title="With these attacks" edge={summary.usedEdge} />
        <Edge title={real ? 'With any attack they can learn' : 'With any attack type'} edge={summary.edge} />
      </div>
      <div>
        <Attacks
          title="Your best attacks"
          used={summary.bestUsed}
          any={summary.best}
          learnt={left.learnable !== undefined}
        />
        <Attacks
          title="Their scariest attacks"
          used={summary.scariestUsed}
          any={summary.scariest}
          learnt={right.learnable !== undefined}
        />
      </div>
    </div>
  );
}

/** Whether the custom entry is in use; without a team it is the only choice. */
function usingCustom(): boolean {
  return battleMember.value === 'custom' || team.value.length === 0;
}

function memberInBattle(): TeamMember | undefined {
  const chosen = battleMember.value;
  return typeof chosen === 'number' ? team.value[chosen] : undefined;
}

function yourPick(trials: AttackTrials): Pick {
  if (usingCustom()) return battleLeft.value;
  const member = memberInBattle();
  return member ? withTrial(member, trials) : EMPTY_PICK;
}

export function BattlePage(): JSX.Element {
  // Your Pokémon go by types until they are there.
  useAttacks(game.value);
  const trialState = useAttackTrials();
  const { trials } = trialState;
  const member = memberInBattle();
  const pick = yourPick(trials);
  const yours = pickToPokemon(pick);
  const opponent = pickToOpponent(battleRight.value);
  const detailsRef = useRef<HTMLDivElement>(null);
  /** Counts picks made in the ranking, which sits below the details they change. */
  const [rankingPicks, setRankingPicks] = useState(0);

  useEffect(() => {
    if (rankingPicks > 0) detailsRef.current?.scrollIntoView({ block: 'nearest' });
  }, [rankingPicks]);

  return (
    <div class={ui.workspace}>
      <h1>Battle</h1>
      <div class={`${styles.battle} ${ui.columns}`}>
        <div class={`${styles.sides} ${ui.spread}`}>
          <div class={`${styles.side} ${ui.column}`}>
            <h2>Opponent</h2>
            <PokemonPicker
              label="Opponent"
              kind="opponent"
              pick={battleRight.value}
              onChange={(pick) => {
                battleRight.value = pick;
              }}
            />
          </div>
          <div class={`${styles.side} ${ui.column}`}>
            <h2>Your Pokémon</h2>
            <TypePlate
              pick={pick}
              emptyText={usingCustom() ? 'No type yet' : 'Choose a Pokémon below'}
            />
            <MemberChoice
              label="Battle with"
              chosen={battleMember.value}
              onChoose={(choice) => {
                battleMember.value = choice;
              }}
            />
            {member && <MemberAttacks member={member} state={trialState} />}
            {usingCustom() && (
              <PokemonPicker
                label="Your Pokémon"
                showPlate={false}
                pick={battleLeft.value}
                onChange={(next) => {
                  battleLeft.value = next;
                }}
              />
            )}
          </div>
        </div>
        <div class={`${styles.panels} ${ui.column}`}>
          {yours && opponent ? (
            <div ref={detailsRef} class={`${ui.results} ${styles.details}`}>
              <BattleResults left={yours} right={opponent} />
            </div>
          ) : (
            <div class={ui.results}>
              <Prompt>Choose both Pokémon to see how they match up</Prompt>
            </div>
          )}
          {opponent && team.value.some(({ type1 }) => type1 !== null) && (
            <div class={ui.results}>
              <TeamRanking
                opponent={opponent}
                trials={trials}
                onChoose={() => {
                  setRankingPicks((count) => count + 1);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
