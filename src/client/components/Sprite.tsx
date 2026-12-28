import type { JSX } from 'preact';

/** Pixel art of a Pokémon. Its name is always shown beside it, so it has no text of its own. */
export function Sprite({ id, size }: { readonly id: number; readonly size: number }): JSX.Element {
  return <img src={`/sprites/${id}.png`} alt="" width={size} height={size} loading="lazy" />;
}
