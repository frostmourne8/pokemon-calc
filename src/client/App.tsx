import type { JSX } from 'preact';
import { LocationProvider, Route, Router, useLocation } from 'preact-iso';
import { useEffect } from 'preact/hooks';
import { CutoffControls } from './components/CutoffControls';
import { GameSelect } from './components/GameSelect';
import { TabNav } from './components/TabNav';
import { BattlePage } from './pages/BattlePage';
import { ChartPage } from './pages/ChartPage';
import { PokemonPage } from './pages/PokemonPage';
import { TeamPage } from './pages/TeamPage';
import styles from './App.module.css';

function RedirectHome(): null {
  const { route } = useLocation();
  useEffect(() => {
    route('/', true);
  }, [route]);
  return null;
}

export function App(): JSX.Element {
  return (
    <LocationProvider>
      <header class={styles.header}>
        <div class={styles.bar}>
          <TabNav />
          <div class={styles.settings}>
            <GameSelect />
            <CutoffControls />
          </div>
        </div>
      </header>
      <main class={styles.main}>
        <Router>
          <Route path="/" component={PokemonPage} />
          <Route path="/battle" component={BattlePage} />
          <Route path="/team" component={TeamPage} />
          <Route path="/chart" component={ChartPage} />
          <Route default component={RedirectHome} />
        </Router>
      </main>
      <footer class={styles.footer}>
        Unofficial fan project, not affiliated with Nintendo or The Pokémon Company. Pokémon names and
        artwork belong to their owners.
      </footer>
    </LocationProvider>
  );
}
