import type { JSX } from 'preact';
import { rankTeam } from '../../shared/battle';
import { formatTimes } from '../../shared/format';
import type { AttackReport, Ratio } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import type { AttackTrials } from '../state/attack-trials';
import { withTrial } from '../state/attack-trials';
import { battleMember, memberLabel, team } from '../state/picks';
import { pickToPokemon } from '../state/pick-attacks';
import { Help } from './Help';
import { Section } from './Results';
import styles from './TeamRanking.module.css';
import { TypeChip } from './TypeChip';

function edgeText(edge: Ratio): string {
  if (edge === null) return 'Neither can damage the other';
  if (edge === Infinity) return "It can't damage you";
  if (edge === 0) return "You can't damage it";
  return edge === 1 ? 'Even' : formatTimes(edge);
}

function Damage({ verb, report }: { readonly verb: string; readonly report: AttackReport }): JSX.Element {
  return (
    <span class={styles.damage}>
      {`${verb} ${formatTimes(report.multiplier)} `}
      {report.multiplier > 0 && report.types.map((type) => <TypeChip key={type.name} type={type} />)}
    </span>
  );
}

interface TeamRankingProps {
  readonly opponent: Pokemon;
  readonly trials: AttackTrials;
  /** Called after a member has been picked here. */
  readonly onChoose: () => void;
}

/** The team, best first, against the opponent; nothing when no member has a type. */
export function TeamRanking({ opponent, trials, onChoose }: TeamRankingProps): JSX.Element | null {
  const members = team.value.flatMap((member, position) => {
    const pokemon = pickToPokemon(withTrial(member, trials));
    if (pokemon === null) return [];
    return [{ pokemon, position, label: memberLabel(member), trying: trials.has(member) }];
  });
  if (members.length === 0) return null;
  const ranked = rankTeam(
    members.map((member) => member.pokemon),
    opponent,
  );
  return (
    <Section
      title="Your team against this opponent"
      help={
        <Help about="the ranking">
          <p>Best first, by damage dealt compared with damage taken, using each member&apos;s attacks.</p>
          <p>Choose one to battle with it.</p>
        </Help>
      }
    >
      <ol class={styles.ranking} aria-label="Team ranking">
        {ranked.map(({ memberIndex, rank, summary }) => {
          const member = members[memberIndex];
          if (!member) return null;
          const { position, label, trying } = member;
          const chosen = battleMember.value === position;
          return (
            <li key={position} class={`${styles.member} ${chosen ? styles.chosen : ''}`}>
              <span class={styles.rank}>{rank}</span>
              <span class={styles.name}>
                <button
                  type="button"
                  class={styles.choose}
                  aria-label={`Battle with ${label}`}
                  aria-pressed={chosen}
                  onClick={() => {
                    battleMember.value = position;
                    onChoose();
                  }}
                >
                  {label}
                </button>
                {trying && <span class={styles.help}> trying other attacks</span>}
              </span>
              <span class={styles.edge}>{edgeText(summary.usedEdge)}</span>
              <span class={styles.details}>
                <Damage verb="Deals" report={summary.bestUsed} />
                <Damage verb="Takes" report={summary.scariestUsed} />
              </span>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
