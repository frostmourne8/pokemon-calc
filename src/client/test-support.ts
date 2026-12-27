import { screen, within } from '@testing-library/preact';

/** The type names in a labelled list, in order. */
export function listed(name: string): readonly (string | null)[] {
  return within(screen.getByRole('list', { name }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent);
}
