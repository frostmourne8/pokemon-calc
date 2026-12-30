import type { JSX } from 'preact';
import { formatTimes } from '../../shared/format';
import type { Type } from '../../shared/types';
import { effectiveness } from '../../shared/types';
import { Help, HelpRow } from '../components/Help';
import { chart, game } from '../state/picks';
import { typeStyle } from '../type-colors';
import styles from './ChartPage.module.css';

function cellClass(multiplier: number): string | undefined {
  if (multiplier === 0) return styles.immune;
  if (multiplier === 1) return undefined;
  return multiplier > 1 ? styles.strong : styles.weak;
}

function Cell({ attack, target }: { readonly attack: Type; readonly target: Type }): JSX.Element {
  const multiplier = effectiveness(attack, target);
  const text = formatTimes(multiplier);
  return (
    <td class={cellClass(multiplier)}>
      {multiplier === 1 ? <span class="visually-hidden">{text}</span> : text}
    </td>
  );
}

export function ChartPage(): JSX.Element {
  const { types } = chart.value;
  return (
    <>
      <HelpRow>
        <h1>Type chart</h1>
        <Help about="the type chart">
          <p>Rows attack, columns defend. Blank squares are normal damage, 1×.</p>
        </Help>
      </HelpRow>
      <p>{`Gen ${game.value.generation}`}</p>
      <div class={styles.scroller} role="region" aria-label="Type chart table" tabIndex={0}>
        <table class={styles.chart}>
          <thead>
            <tr>
              <td />
              {types.map((type) => (
                <th key={type.name} scope="col" style={typeStyle(type.name)}>
                  <span class={styles.vertical}>{type.label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {types.map((attack) => (
              <tr key={attack.name}>
                <th scope="row" style={typeStyle(attack.name)}>
                  {attack.label}
                </th>
                {types.map((target) => (
                  <Cell key={target.name} attack={attack} target={target} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
