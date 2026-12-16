import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { apiRouter } from './controllers';
import { db } from './shared/db';
import { AppError } from './shared/errors';
import { outboxWorker } from './shared/outboxWorker';
import { env } from './shared/env';

export function createApp(): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      app: 'ERP TechSupply Solutions',
      modo: db.isDemoMode ? 'DEMO (sin PostgreSQL)' : 'POSTGRES',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', apiRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  // Manejador de errores centralizado
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
        details: err.details,
      });
      return;
    }
    console.error('[error]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Error interno',
      code: 'INTERNAL_ERROR',
    });
  });

  return app;
}

export async function startServer(): Promise<void> {
  await db.init();
  const app = createApp();

  // Worker del outbox tras COMMIT (se omite en modo demo)
  if (!db.isDemoMode) {
    outboxWorker.start();
  }

  app.listen(env.port, () => {
    console.info(`[server] ERP TechSupply Solutions API escuchando en http://localhost:${env.port}`);
    console.info(`[server] Modo: ${db.isDemoMode ? 'DEMO (fallback en memoria)' : 'PostgreSQL'}`);
    console.info(`[server] Health: http://localhost:${env.port}/api/health`);
    if (db.isDemoMode) {
      console.info('[server] Login demo: admin/admin123, compras/compras123, ventas/ventas123, ...');
    }
  });
}
