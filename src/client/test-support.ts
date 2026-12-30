import { fireEvent, screen, within } from '@testing-library/preact';

/** The type names in a labelled list, in order. */
export function listed(name: string): readonly (string | null)[] {
  return within(screen.getByRole('list', { name }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent);
}

/** Removes a member on the Team tab, which asks first. */
export function removeMember(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: `Remove ${name}` }));
  fireEvent.click(screen.getByRole('button', { name: `Yes, remove ${name}` }));
}

/** Makes up a Pokémon on the Team tab, up to where it can be added. */
export function makeCustom(...types: readonly string[]): void {
  fireEvent.click(screen.getByRole('button', { name: 'Make a custom Pokémon' }));
  for (const name of types) {
    fireEvent.click(within(screen.getByRole('group', { name: 'Types' })).getByRole('button', { name }));
  }
  fireEvent.click(screen.getByRole('button', { name: 'Use this Pokémon' }));
}
