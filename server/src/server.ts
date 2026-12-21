import 'dotenv/config';
import { validateEnv } from './config/env.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';

validateEnv();

const PORT = process.env.PORT || 5000;

createApp().listen(PORT, () => {
  logger.info(`Server running on http://localhost:${PORT}`);
});
