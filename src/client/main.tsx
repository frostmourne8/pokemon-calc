import { render } from 'preact';
import '@fontsource/m-plus-rounded-1c/latin-500.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import './styles/theme.css';
import './styles/base.css';
import { App } from './App';
import { loadCaught, startSavingCaught } from './state/caught';
import { loadPicks, startSavingPicks } from './state/storage';

loadPicks();
startSavingPicks();
loadCaught();
startSavingCaught();

const root = document.getElementById('app');
if (!root) throw new Error('#app element not found');

render(<App />, root);
