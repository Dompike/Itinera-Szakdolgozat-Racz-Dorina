import { createApp } from './app.ts';
import { config } from './config.ts';
import { logger } from './logger.ts';

// A program belépési pontja: elindítja a webszervert.
createApp().listen(config.port, () => {
  logger.info('Itinera API started', {
    url: `http://localhost:${config.port}/api/health`,
    environment: config.environment,
  });
});
