import type { Type } from './types';

export function names(types: readonly Type[] | undefined): readonly string[] {
  return (types ?? []).map((type) => type.name);
}
