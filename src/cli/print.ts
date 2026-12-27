import type { BattleSummary } from '../shared/battle';
import { formatPercent, formatPokemon, formatRatioPercent } from '../shared/format';
import type { AttackReport, Cutoffs, Ratio, TypeGroup } from '../shared/matchups';
import { addedCoverage, defences, matchups } from '../shared/matchups';
import type { Pokemon } from '../shared/pokemon';
import { pairingCoverage, teamSummary } from '../shared/team';
import type { Type } from '../shared/types';
import { AllTypes, effectiveness } from '../shared/types';

const RULE = '================================';
const CHART_CORNER = '    ';

const DEFENCE_LABELS: ReadonlyMap<Ratio, string> = new Map([
  [4, 'Very Weak'],
  [2, 'Weak'],
  [1, 'Neutral'],
  [0.5, 'Resistant'],
  [0.25, 'Very Resistant'],
  [0, 'Immune'],
]);

function listTypes(types: readonly Type[]): string {
  return types.length > 0 ? types.map((type) => type.name).join(', ') : 'None';
}

function chartSymbol(multiplier: number): string {
  if (multiplier === 0) return '0';
  if (multiplier === 1) return ' ';
  return multiplier > 1 ? '+' : '-';
}

export function typesLines(): readonly string[] {
  return [
    `${CHART_CORNER}${AllTypes.map((type) => type.name).join(' ')}`,
    ...AllTypes.map((attack) =>
      [attack.name, ...AllTypes.map((t) => ` ${chartSymbol(effectiveness(attack, t))} `)].join(' '),
    ),
  ];
}

export function attackLines<V extends Ratio>(
  groups: readonly TypeGroup<V>[],
  format: (value: V) => string,
): readonly string[] {
  return groups.map(({ value, types }) => `${format(value)} - ${listTypes(types)}`);
}

function reportLine(label: string, report: AttackReport): string {
  return `${label} [${formatPercent(report.multiplier)}]: ${listTypes(report.types)}`;
}

export function battleLines(summary: BattleSummary): readonly string[] {
  return [
    reportLine('Best Attacks', summary.best),
    reportLine('Best Typed Attacks', summary.bestTyped),
    '',
    reportLine('Scariest Attacks', summary.scariest),
    reportLine('Scariest Typed Attacks', summary.scariestTyped),
    '',
    `Attack Offset: ${formatRatioPercent(summary.edge)}`,
    `Typed Attack Offset: ${formatRatioPercent(summary.typedEdge)}`,
  ];
}

export function pokemonLines(pokemon: Pokemon, cutoffs: Cutoffs): readonly string[] {
  const { good, bad } = matchups(pokemon, cutoffs);
  const added = addedCoverage(pokemon, cutoffs);
  return [
    'Effectiveness',
    RULE,
    ...defences(pokemon).map(
      ({ value, types }) => `${DEFENCE_LABELS.get(value) ?? String(value)}: ${listTypes(types)}`,
    ),
    '',
    'Matchups',
    RULE,
    `Good Against: ${listTypes(good)}`,
    `Bad Against: ${listTypes(bad)}`,
    '',
    'Attack types that add good matchups',
    RULE,
    ...(added.length > 0
      ? added.map(({ attack, targets }) => `${attack.name} - ${listTypes(targets)}`)
      : ['None']),
  ];
}

export function teamLines(team: readonly Pokemon[], cutoffs: Cutoffs): readonly string[] {
  const { coverage, uncovered } = teamSummary(team, cutoffs);
  const pairings = pairingCoverage(team, cutoffs);
  const covered = pairings.filter(({ memberIndexes }) => memberIndexes.length > 0);
  const labels = team.map((pokemon) => `(${formatPokemon(pokemon)})`);
  return [
    ...coverage.map(({ type, memberIndexes }) => {
      const members = labels.filter((_, index) => memberIndexes.includes(index));
      return `${type.name} - ${members.length > 0 ? members.join(', ') : 'None'}`;
    }),
    '',
    `Uncovered Types: ${listTypes(uncovered)}`,
    `Covers ${covered.length} of ${pairings.length} type combinations`,
  ];
}
