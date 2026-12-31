import type { JSX } from 'preact';
import { formatTimes } from '../../shared/format';
import type { Ratio } from '../../shared/matchups';
import type { Pokemon } from '../../shared/pokemon';
import { pokemonTypes } from '../../shared/pokemon';
import { describeMatchup, GRADE_NAMES } from '../grade-text';
import type { BattleRow } from '../state/battles';
import { battleRows } from '../state/battles';
import type { Pick } from '../state/picks';
import { chosenMaxLevel, pokemonMember } from '../state/picks';
import { Help } from './Help';
import { LeanMark, LeanNote } from './LeanMark';
import { HitList } from './HitList';
import { Section } from './Results';
import styles from './SendOut.module.css';
import { TeamPill } from './TeamPill';

function verdict(ratio: Ratio): string {
  if (ratio === null) return 'No damage';
  return ratio === Infinity ? 'Immune' : formatTimes(ratio);
}

function Row({ row, opponent }: { readonly row: BattleRow; readonly opponent: Pokemon }): JSX.Element {
  const { index, label, member, pokemon, ratio, grade, lean, deals, takes, mightTake } = row;
  const best = deals.filter(({ multiplier }, place) => place === 0 && multiplier > 0);
  return (
    <li class={styles.row} data-grade={grade}>
      <TeamPill
        name={label}
        types={pokemonTypes(pokemon)}
        species={member.species}
        onOpen={() => {
          pokemonMember.value = index;
        }}
      >
        <span class={styles.verdict} title={describeMatchup(grade, ratio, lean)}>
          <strong>
            {lean && <LeanMark lean={lean} />}
            {verdict(ratio)}
          </strong>
          <small>{GRADE_NAMES[grade]}</small>
        </span>
      </TeamPill>
      <HitList
        label="Use"
        source={pokemon}
        hits={best}
        none="Nothing that hurts it"
        rest={{ text: 'or', label: 'Other attacks', hits: best.length === 0 ? [] : deals.slice(1) }}
      />
      <HitList
        label="Takes"
        source={opponent}
        hits={takes}
        none="No damage"
        rest={{ text: 'maybe', label: 'Might take', hits: mightTake }}
      />
    </li>
  );
}

interface SendOutProps {
  readonly pick: Pick;
  readonly opponent: Pokemon;
}

/** The team against the opponent, the best to send out first, with the attack to use. */
export function SendOut({ pick, opponent }: SendOutProps): JSX.Element {
  const rows = battleRows(pick, opponent);
  const anyGood = rows.some(({ grade }) => grade === 'good' || grade === 'very-good');
  return (
    <Section
      title="Who to send out"
      help={
        <Help about="who to send out">
          <p>
            Best first, by the damage it deals compared with what it takes. Green is good and red is bad, by the
            cutoffs in the settings.
          </p>
          <LeanNote />
          <p>
            The attack that does the most damage comes first, by its type here, its power and the stat it uses. One
            bar of three marks weak ones, which others beat wherever they are super effective. Point at
            one or tap it to see its power.
          </p>
          <p>
            {`After "maybe" is worse that the opponent could have learned by leveling up${chosenMaxLevel.value === null ? '' : ' to your max level'}.`}
          </p>
        </Help>
      }
    >
      {rows.length === 0 ? (
        <p>
          Build a team on the <a href="/team">Team</a> tab to see who does best.
        </p>
      ) : (
        <>
          {!anyGood && <p>Nobody on your team is good against it.</p>}
          <ol class={styles.rows} aria-label="Team, best first">
            {rows.map((row) => (
              <Row key={row.index} row={row} opponent={opponent} />
            ))}
          </ol>
        </>
      )}
    </Section>
  );
}
