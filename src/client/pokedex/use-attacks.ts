import { useEffect, useState } from 'preact/hooks';
import type { Game } from '../../shared/games';
import type { GameAttacks } from './attacks';
import { loadAttacks, loadedAttacks } from './attacks';

export interface AttacksState {
  /** Null until they are there. */
  readonly attacks: GameAttacks | null;
  readonly failed: boolean;
  readonly retry: () => void;
}

/** A game's attacks, which are loaded apart from the app because there are many. */
export function useAttacks(game: Game): AttacksState {
  const [failedGame, setFailedGame] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let current = true;
    async function load(): Promise<void> {
      setFailedGame(null);
      try {
        await loadAttacks(game);
      } catch {
        if (current) setFailedGame(game.id);
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [game, tries]);
  return {
    attacks: loadedAttacks.value.get(game.id) ?? null,
    failed: failedGame === game.id,
    retry: () => {
      setTries((count) => count + 1);
    },
  };
}
