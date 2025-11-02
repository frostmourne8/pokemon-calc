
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
    Fairy: 'Fai'
}

export type TypeName = typeof TypeName[keyof typeof TypeName];

interface Effectiveness {
    name: string,
    multipler: number;
}

export const Strong: Effectiveness = {
    name: 'Strong',
    multipler: 2
}

export const Weak: Effectiveness = {
    name: 'Weak',
    multipler: 0.5
}

export const Neutral: Effectiveness = {
    name: 'Neutral',
    multipler: 1
}

export const Immune: Effectiveness = {
    name: 'Immune',
    multipler: 0
}

export const TypedMultiplier = 1.5;

type TypesEffectiveness = Partial<Record<TypeName, Effectiveness>>;

export interface Type {
    name: TypeName;
    effective: TypesEffectiveness;
}

export const Normal: Type = {
    name: TypeName.Normal,
    effective: {
        [TypeName.Rock]: Weak,
        [TypeName.Ghost]: Immune,
        [TypeName.Steel]: Weak
    }
}

export const Fire: Type = {
    name: TypeName.Fire,
    effective: {
        [TypeName.Fire]: Weak,
        [TypeName.Water]: Weak,
        [TypeName.Grass]: Strong,
        [TypeName.Ice]: Strong,
        [TypeName.Bug]: Strong,
        [TypeName.Rock]: Weak,
        [TypeName.Dragon]: Weak,
        [TypeName.Steel]: Strong,
    }
}

export const Water: Type = {
    name: TypeName.Water,
    effective: {
        [TypeName.Fire]: Strong,
        [TypeName.Water]: Weak,
        [TypeName.Grass]: Weak,
        [TypeName.Ground]: Strong,
        [TypeName.Rock]: Strong,
        [TypeName.Dragon]: Weak
    }
}

export const Electric: Type = {
    name: TypeName.Electric,
    effective: {
        [TypeName.Water]: Strong,
        [TypeName.Electric]: Weak,
        [TypeName.Grass]: Weak,
        [TypeName.Ground]: Immune,
        [TypeName.Flying]: Strong,
        [TypeName.Dragon]: Weak
    }
}

export const Grass: Type = {
    name: TypeName.Grass,
    effective: {
        [TypeName.Fire]: Weak,
        [TypeName.Water]: Strong,
        [TypeName.Grass]: Weak,
        [TypeName.Poison]: Weak,
        [TypeName.Ground]: Strong,
        [TypeName.Flying]: Weak,
        [TypeName.Bug]: Weak,
        [TypeName.Rock]: Strong,
        [TypeName.Dragon]: Weak,
        [TypeName.Steel]: Weak
    }
}

export const Ice: Type = {
    name: TypeName.Ice,
    effective: {
        [TypeName.Fire]: Weak,
        [TypeName.Water]: Weak,
        [TypeName.Grass]: Strong,
        [TypeName.Ice]: Weak,
        [TypeName.Ground]: Strong,
        [TypeName.Flying]: Strong,
        [TypeName.Dragon]: Strong,
        [TypeName.Steel]: Weak
    }
}

export const Fighting: Type = {
    name:TypeName.Fighting,
    effective:{
        [TypeName.Normal]: Strong,
        [TypeName.Ice]: Strong,
        [TypeName.Poison]: Weak,
        [TypeName.Flying]: Weak,
        [TypeName.Psychic]: Weak,
        [TypeName.Bug]: Weak,
        [TypeName.Rock]: Strong,
        [TypeName.Ghost]: Immune,
        [TypeName.Dark]: Strong,
        [TypeName.Steel]: Strong,
        [TypeName.Fairy]: Weak
    }
}

export const Poison: Type = {
    name: TypeName.Poison,
    effective: {
        [TypeName.Grass]: Strong,
        [TypeName.Poison]: Weak,
        [TypeName.Ground]: Weak,
        [TypeName.Rock]: Weak,
        [TypeName.Ghost]: Weak,
        [TypeName.Steel]: Immune,
        [TypeName.Fairy]: Strong
    }
}

export const Ground: Type = {
    name: TypeName.Ground,
    effective: {
        [TypeName.Fire]: Strong,
        [TypeName.Electric]: Strong,
        [TypeName.Grass]: Weak,
        [TypeName.Poison]: Strong,
        [TypeName.Flying]: Immune,
        [TypeName.Bug]: Weak,
        [TypeName.Rock]: Strong,
        [TypeName.Steel]: Strong
    }
}

export const Flying: Type = {
    name: TypeName.Flying,
    effective: {
        [TypeName.Electric]: Weak,
        [TypeName.Grass]: Strong,
        [TypeName.Fighting]: Strong,
        [TypeName.Bug]: Strong,
        [TypeName.Rock]: Weak,
        [TypeName.Steel]: Weak
    }
}

export const Psychic: Type = {
    name: TypeName.Psychic,
    effective: {
        [TypeName.Fighting]: Strong,
        [TypeName.Poison]: Strong,
        [TypeName.Psychic]: Weak,
        [TypeName.Dark]: Immune,
        [TypeName.Steel]: Weak
    }
}

export const Bug: Type = {
    name: TypeName.Bug,
    effective: {
        [TypeName.Fire]: Weak,
        [TypeName.Grass]: Strong,
        [TypeName.Fighting]: Weak,
        [TypeName.Poison]: Weak,
        [TypeName.Flying]: Weak,
        [TypeName.Psychic]: Strong,
        [TypeName.Ghost]: Weak,
        [TypeName.Dark]: Strong,
        [TypeName.Steel]: Weak,
        [TypeName.Fairy]: Weak
    }
}

export const Rock: Type = {
    name: TypeName.Rock,
    effective: {
        [TypeName.Fire]: Strong,
        [TypeName.Ice]: Strong,
        [TypeName.Fighting]: Weak,
        [TypeName.Ground]: Weak,
        [TypeName.Flying]: Strong,
        [TypeName.Bug]: Strong,
        [TypeName.Steel]: Weak
    }
}

export const Ghost: Type = {
    name: TypeName.Ghost,
    effective: {
        [TypeName.Normal]: Immune,
        [TypeName.Psychic]: Strong,
        [TypeName.Ghost]: Strong,
        [TypeName.Dark]: Weak
    }
}

export const Dragon: Type = {
    name: TypeName.Dragon,
    effective: {
        [TypeName.Dragon]: Strong,
        [TypeName.Steel]: Weak,
        [TypeName.Fairy]: Immune
    }
}

export const Dark: Type = {
    name: TypeName.Dark,
    effective: {
        [TypeName.Fighting]: Weak,
        [TypeName.Psychic]: Strong,
        [TypeName.Ghost]: Strong,
        [TypeName.Dark]: Weak,
        [TypeName.Fairy]: Weak
    }
}

export const Steel: Type = {
    name: TypeName.Steel,
    effective: {
        [TypeName.Fire]: Weak,
        [TypeName.Water]: Weak,
        [TypeName.Electric]: Weak,
        [TypeName.Ice]: Strong,
        [TypeName.Rock]: Strong,
        [TypeName.Steel]: Weak,
        [TypeName.Fairy]: Strong
    }
}

export const Fairy: Type = {
    name: TypeName.Fairy,
    effective: {
        [TypeName.Fire]: Weak,
        [TypeName.Fighting]: Strong,
        [TypeName.Poison]: Weak,
        [TypeName.Dragon]: Strong,
        [TypeName.Dark]: Strong,
        [TypeName.Steel]: Weak
    }
}

export const AllTypes: Type[] = [
    Normal, Fire, Water, Electric, Grass, Ice, Fighting, Poison, Ground,
    Flying, Psychic, Bug, Rock, Ghost, Dragon, Dark, Steel, Fairy
];
export const Types: Record<TypeName, Type> = AllTypes.reduce((acc, type) => {
  acc[type.name] = type;
  return acc;
}, {} as Record<TypeName, Type>);

export function toType(name: string): Type {
    const type = Types[name];
    if(typeof type === 'undefined') throw new Error(`No type found with name ${name}`);

    return type;
}

export function printTypes(types: Type[]) {
    const typeNames = types.map(({name}) => name);
    console.info(`    ${typeNames.join(' ')}`);
    for(const type of types) {
        const row = [type.name];
        for(const enemy of types) {
            const eff = type.effective[enemy.name];
            const symbol = effectinessSymbol(eff);
            
            row.push(` ${symbol} `);
        }

        console.info(row.join(' '));
    }
}

function effectinessSymbol(effectiveness: Effectiveness | undefined): string {
    if(!effectiveness) return ' ';

    switch(effectiveness) {
        case Strong:
            return '+';
        case Weak:
            return '-';
        case Immune:
            return '0';
        default:
            throw new Error('Should not be here');
    }
}