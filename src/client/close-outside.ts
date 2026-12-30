import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';

/** Closes something that is open when anything outside it is pressed or focused. */
export function useCloseOutside(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void): void {
  useEffect(() => {
    if (!open) return undefined;
    function closeOutside({ target }: Event): void {
      if (target instanceof Node && !ref.current?.contains(target)) close();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `close` only sets state, so any will do
  }, [open]);
}
