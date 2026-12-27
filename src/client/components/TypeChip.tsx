import type { JSX } from 'preact';
import type { Type } from '../../shared/types';
import { typeStyle } from '../type-colors';
import styles from './TypeChip.module.css';

export function TypeChip({ type }: { readonly type: Type }): JSX.Element {
  return (
    <span class={styles.chip} style={typeStyle(type.name)}>
      {type.label}
    </span>
  );
}
