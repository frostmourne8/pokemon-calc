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

/** Picks types under "Find by type". */
export function findByType(...types: readonly string[]): void {
  fireEvent.click(screen.getByRole('button', { name: 'Find by type' }));
  for (const name of types) {
    fireEvent.click(within(screen.getByRole('group', { name: 'Types' })).getByRole('button', { name }));
  }
}

/** Finds a Pokémon by name. */
export function findByName(name: string): void {
  const box = screen.getByRole('combobox', { name: 'Search by name' });
  fireEvent.input(box, { target: { value: name } });
  fireEvent.keyDown(box, { key: 'Enter' });
}
