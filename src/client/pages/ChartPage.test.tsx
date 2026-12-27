// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { ChartPage } from './ChartPage';

afterEach(cleanup);

function cell(attack: string, defender: string): string | null | undefined {
  const columns = screen.getAllByRole('columnheader').map((header) => header.textContent);
  const row = screen.getByRole('rowheader', { name: attack }).closest('tr');
  if (!row) throw new Error(`No row for ${attack}`);
  return within(row).getAllByRole('cell')[columns.indexOf(defender)]?.textContent;
}

it('shows every attack type against every defending type', () => {
  render(<ChartPage />);
  expect(screen.getAllByRole('columnheader')).toHaveLength(18);
  expect(screen.getAllByRole('rowheader')).toHaveLength(18);
  expect(cell('Fire', 'Grass')).toBe('2×');
  expect(cell('Fire', 'Water')).toBe('0.5×');
  expect(cell('Normal', 'Ghost')).toBe('0×');
  expect(cell('Normal', 'Fire')).toBe('1×');
});
