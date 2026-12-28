export const TypeName = {
  Normal: 'Nor',
  Fire: 'Fir',
  Water: 'Wat',
  Electric: 'Ele',
  Grass: 'Gra',
  Ice: 'Ice',
  Fighting: 'Fig',
  Poison: 'Poi',
  Ground: 'Gro',
  Flying: 'Fly',
  Psychic: 'Psy',
  Bug: 'Bug',
  Rock: 'Roc',
  Ghost: 'Gho',
  Dragon: 'Dra',
  Dark: 'Dar',
  Steel: 'Ste',
  Fairy: 'Fai',
} as const;

export type TypeName = (typeof TypeName)[keyof typeof TypeName];

export interface Type {
  readonly name: TypeName;
  readonly label: string;
  /** Damage multipliers when attacking each type; unlisted types are neutral. */
  readonly effective: Readonly<Partial<Record<TypeName, number>>>;
}

const STRONG = 2;
const NEUTRAL = 1;
const WEAK = 0.5;
const IMMUNE = 0;

const TYPES: Readonly<Record<TypeName, Type>> = {
  [TypeName.Normal]: {
    name: TypeName.Normal,
    label: 'Normal',
    effective: {
      [TypeName.Rock]: WEAK,
      [TypeName.Ghost]: IMMUNE,
      [TypeName.Steel]: WEAK,
    },
  },
  [TypeName.Fire]: {
    name: TypeName.Fire,
    label: 'Fire',
    effective: {
      [TypeName.Fire]: WEAK,
      [TypeName.Water]: WEAK,
      [TypeName.Grass]: STRONG,
      [TypeName.Ice]: STRONG,
      [TypeName.Bug]: STRONG,
      [TypeName.Rock]: WEAK,
      [TypeName.Dragon]: WEAK,
      [TypeName.Steel]: STRONG,
    },
  },
  [TypeName.Water]: {
    name: TypeName.Water,
    label: 'Water',
    effective: {
      [TypeName.Fire]: STRONG,
      [TypeName.Water]: WEAK,
      [TypeName.Grass]: WEAK,
      [TypeName.Ground]: STRONG,
      [TypeName.Rock]: STRONG,
      [TypeName.Dragon]: WEAK,
    },
  },
  [TypeName.Electric]: {
    name: TypeName.Electric,
    label: 'Electric',
    effective: {
      [TypeName.Water]: STRONG,
      [TypeName.Electric]: WEAK,
      [TypeName.Grass]: WEAK,
      [TypeName.Ground]: IMMUNE,
      [TypeName.Flying]: STRONG,
      [TypeName.Dragon]: WEAK,
    },
  },
  [TypeName.Grass]: {
    name: TypeName.Grass,
    label: 'Grass',
    effective: {
      [TypeName.Fire]: WEAK,
      [TypeName.Water]: STRONG,
      [TypeName.Grass]: WEAK,
      [TypeName.Poison]: WEAK,
      [TypeName.Ground]: STRONG,
      [TypeName.Flying]: WEAK,
      [TypeName.Bug]: WEAK,
      [TypeName.Rock]: STRONG,
      [TypeName.Dragon]: WEAK,
      [TypeName.Steel]: WEAK,
    },
  },
  [TypeName.Ice]: {
    name: TypeName.Ice,
    label: 'Ice',
    effective: {
      [TypeName.Fire]: WEAK,
      [TypeName.Water]: WEAK,
      [TypeName.Grass]: STRONG,
      [TypeName.Ice]: WEAK,
      [TypeName.Ground]: STRONG,
      [TypeName.Flying]: STRONG,
      [TypeName.Dragon]: STRONG,
      [TypeName.Steel]: WEAK,
    },
  },
  [TypeName.Fighting]: {
    name: TypeName.Fighting,
    label: 'Fighting',
    effective: {
      [TypeName.Normal]: STRONG,
      [TypeName.Ice]: STRONG,
      [TypeName.Poison]: WEAK,
      [TypeName.Flying]: WEAK,
      [TypeName.Psychic]: WEAK,
      [TypeName.Bug]: WEAK,
      [TypeName.Rock]: STRONG,
      [TypeName.Ghost]: IMMUNE,
      [TypeName.Dark]: STRONG,
      [TypeName.Steel]: STRONG,
      [TypeName.Fairy]: WEAK,
    },
  },
  [TypeName.Poison]: {
    name: TypeName.Poison,
    label: 'Poison',
    effective: {
      [TypeName.Grass]: STRONG,
      [TypeName.Poison]: WEAK,
      [TypeName.Ground]: WEAK,
      [TypeName.Rock]: WEAK,
      [TypeName.Ghost]: WEAK,
      [TypeName.Steel]: IMMUNE,
      [TypeName.Fairy]: STRONG,
    },
  },
  [TypeName.Ground]: {
    name: TypeName.Ground,
    label: 'Ground',
    effective: {
      [TypeName.Fire]: STRONG,
      [TypeName.Electric]: STRONG,
      [TypeName.Grass]: WEAK,
      [TypeName.Poison]: STRONG,
      [TypeName.Flying]: IMMUNE,
      [TypeName.Bug]: WEAK,
      [TypeName.Rock]: STRONG,
      [TypeName.Steel]: STRONG,
    },
  },
  [TypeName.Flying]: {
    name: TypeName.Flying,
    label: 'Flying',
    effective: {
      [TypeName.Electric]: WEAK,
      [TypeName.Grass]: STRONG,
      [TypeName.Fighting]: STRONG,
      [TypeName.Bug]: STRONG,
      [TypeName.Rock]: WEAK,
      [TypeName.Steel]: WEAK,
    },
  },
  [TypeName.Psychic]: {
    name: TypeName.Psychic,
    label: 'Psychic',
    effective: {
      [TypeName.Fighting]: STRONG,
      [TypeName.Poison]: STRONG,
      [TypeName.Psychic]: WEAK,
      [TypeName.Dark]: IMMUNE,
      [TypeName.Steel]: WEAK,
    },
  },
  [TypeName.Bug]: {
    name: TypeName.Bug,
    label: 'Bug',
    effective: {
      [TypeName.Fire]: WEAK,
      [TypeName.Grass]: STRONG,
      [TypeName.Fighting]: WEAK,
      [TypeName.Poison]: WEAK,
      [TypeName.Flying]: WEAK,
      [TypeName.Psychic]: STRONG,
      [TypeName.Ghost]: WEAK,
      [TypeName.Dark]: STRONG,
      [TypeName.Steel]: WEAK,
      [TypeName.Fairy]: WEAK,
    },
  },
  [TypeName.Rock]: {
    name: TypeName.Rock,
    label: 'Rock',
    effective: {
      [TypeName.Fire]: STRONG,
      [TypeName.Ice]: STRONG,
      [TypeName.Fighting]: WEAK,
      [TypeName.Ground]: WEAK,
      [TypeName.Flying]: STRONG,
      [TypeName.Bug]: STRONG,
      [TypeName.Steel]: WEAK,
    },
  },
  [TypeName.Ghost]: {
    name: TypeName.Ghost,
    label: 'Ghost',
    effective: {
      [TypeName.Normal]: IMMUNE,
      [TypeName.Psychic]: STRONG,
      [TypeName.Ghost]: STRONG,
      [TypeName.Dark]: WEAK,
    },
  },
  [TypeName.Dragon]: {
    name: TypeName.Dragon,
    label: 'Dragon',
    effective: {
      [TypeName.Dragon]: STRONG,
      [TypeName.Steel]: WEAK,
      [TypeName.Fairy]: IMMUNE,
    },
  },
  [TypeName.Dark]: {
    name: TypeName.Dark,
    label: 'Dark',
    effective: {
      [TypeName.Fighting]: WEAK,
      [TypeName.Psychic]: STRONG,
      [TypeName.Ghost]: STRONG,
      [TypeName.Dark]: WEAK,
      [TypeName.Fairy]: WEAK,
    },
  },
  [TypeName.Steel]: {
    name: TypeName.Steel,
    label: 'Steel',
    effective: {
      [TypeName.Fire]: WEAK,
      [TypeName.Water]: WEAK,
      [TypeName.Electric]: WEAK,
      [TypeName.Ice]: STRONG,
      [TypeName.Rock]: STRONG,
      [TypeName.Steel]: WEAK,
      [TypeName.Fairy]: STRONG,
    },
  },
  [TypeName.Fairy]: {
    name: TypeName.Fairy,
    label: 'Fairy',
    effective: {
      [TypeName.Fire]: WEAK,
      [TypeName.Fighting]: STRONG,
      [TypeName.Poison]: WEAK,
      [TypeName.Dragon]: STRONG,
      [TypeName.Dark]: STRONG,
      [TypeName.Steel]: WEAK,
    },
  },
};

/** Every type, in the order the games list them. */
export const AllTypes: readonly Type[] = Object.values(TYPES);

export const GENERATIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export type Generation = (typeof GENERATIONS)[number];
export const LATEST_GENERATION: Generation = 9;

/** The types that exist in a generation, and how they affect each other. */
export interface TypeChart {
  readonly types: readonly Type[];
  /** The type with this name, or undefined when these games don't have it. */
  readonly find: (name: string) => Type | undefined;
}

type Changes = Readonly<Partial<Record<TypeName, Type['effective']>>>;

function buildChart(missing: readonly TypeName[], changes: Changes): TypeChart {
  const types = AllTypes.filter(({ name }) => !missing.includes(name)).map((type) => ({
    ...type,
    effective: { ...type.effective, ...changes[type.name] },
  }));
  return { types, find: (name) => types.find((type) => type.name === name) };
}

/** Gen 6 and later. */
export const MODERN_CHART: TypeChart = {
  types: AllTypes,
  find: (name) => AllTypes.find((type) => type.name === name),
};

const GEN_2_TO_5_CHART = buildChart([TypeName.Fairy], {
  [TypeName.Ghost]: { [TypeName.Steel]: WEAK },
  [TypeName.Dark]: { [TypeName.Steel]: WEAK },
});

const GEN_1_CHART = buildChart([TypeName.Dark, TypeName.Steel, TypeName.Fairy], {
  [TypeName.Ghost]: { [TypeName.Psychic]: IMMUNE },
  [TypeName.Bug]: { [TypeName.Poison]: STRONG },
  [TypeName.Poison]: { [TypeName.Bug]: STRONG },
  [TypeName.Ice]: { [TypeName.Fire]: NEUTRAL },
});

export function chartFor(generation: Generation): TypeChart {
  if (generation === 1) return GEN_1_CHART;
  return generation <= 5 ? GEN_2_TO_5_CHART : MODERN_CHART;
}

const chartByType: ReadonlyMap<Type, TypeChart> = new Map(
  [GEN_1_CHART, GEN_2_TO_5_CHART, MODERN_CHART].flatMap((chart) =>
    chart.types.map((type) => [type, chart] as const),
  ),
);

/** The chart a type belongs to. Every type of a Pokémon comes from the same one. */
export function chartOf(type: Type): TypeChart {
  return chartByType.get(type) ?? MODERN_CHART;
}

export function isTypeName(value: unknown): value is TypeName {
  return AllTypes.some((type) => type.name === value);
}

/** The type as it is in Gen 6 and later. */
export function toType(name: string): Type {
  if (!isTypeName(name)) throw new Error(`No type found with name ${name}`);
  return TYPES[name];
}

/** The damage multiplier of an attack type against a single defending type. */
export function effectiveness(attack: Type, target: Type): number {
  return attack.effective[target.name] ?? NEUTRAL;
}
