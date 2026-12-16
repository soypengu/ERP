import { startServer } from './app';

startServer().catch((err) => {
  console.error('[server] No fue posible iniciar:', err);
  process.exit(1);
});
