import { version } from './package.json';

// Keep the previous prototype's art out of the shipped game.
export default {
  define: { __GAME_VERSION__: JSON.stringify(version) },
  build: { copyPublicDir: false },
};
