import { createApp } from './app.ts';
import { config } from './config.ts';

// A program belépési pontja: elindítja a webszervert.
createApp().listen(config.port, () => {
  console.log(`Az Itinera API fut: http://localhost:${config.port}/api/health`);
});
