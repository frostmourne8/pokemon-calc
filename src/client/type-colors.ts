import type { TypeName } from '../shared/types';

export interface TypeColor {
  readonly background: string;
  readonly text: string;
}

const INK = '#14182a';
const WHITE = '#ffffff';

/** Based on the games' type colours, adjusted where needed so the text stays readable. */
export const TYPE_COLORS: Readonly<Record<TypeName, TypeColor>> = {
  Nor: { background: '#a3a5a3', text: INK },
  Fir: { background: '#e02526', text: WHITE },
  Wat: { background: '#1f6fd6', text: WHITE },
  Ele: { background: '#fac000', text: INK },
  Gra: { background: '#4db52f', text: INK },
  Ice: { background: '#3dcef3', text: INK },
  Fig: { background: '#ff8a14', text: INK },
  Poi: { background: '#9141cb', text: WHITE },
  Gro: { background: '#915121', text: WHITE },
  Fly: { background: '#81b9ef', text: INK },
  Psy: { background: '#f4628f', text: INK },
  Bug: { background: '#a3b321', text: INK },
  Roc: { background: '#b8b28a', text: INK },
  Gho: { background: '#704170', text: WHITE },
  Dra: { background: '#4d5ddd', text: WHITE },
  Dar: { background: '#5a4748', text: WHITE },
  Ste: { background: '#6bacc3', text: INK },
  Fai: { background: '#f08af0', text: INK },
};

export function typeStyle(name: TypeName): { readonly background: string; readonly color: string } {
  const { background, text } = TYPE_COLORS[name];
  return { background, color: text };
}
