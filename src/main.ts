import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/pirata-one';
import '@fontsource-variable/fredoka';
import '@fontsource/alfa-slab-one';
import '@fontsource/lilita-one';
import '@fontsource/cinzel/700.css';
import '@fontsource/bungee';
import '@fontsource/chewy';
import '@fontsource-variable/big-shoulders-display';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import './lib/appearance.svelte';
import { route } from './lib/router.svelte';
import { initUpdates } from './lib/update.svelte';

initUpdates(() => route.path[0] === 'play');

export default mount(App, { target: document.getElementById('app')! });
