import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { optionalAuth } from './src/server/auth.ts';
import { authRouter } from './src/server/routes/authRoutes.ts';
import { chatRouter } from './src/server/routes/chatRoutes.ts';
import { publicCustomerRouter } from './src/server/routes/publicCustomerRoutes.ts';
import { roleRouter } from './src/server/routes/roleRoutes.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '2mb' }));
  app.use(optionalAuth);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'CraveO' });
  });

  // API Routers
  app.use('/api/auth', authRouter);
  app.use('/api', publicCustomerRouter);
  app.use('/api', roleRouter);
  app.use('/api/chat', chatRouter);

  // Unknown API routes return JSON 404 instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CraveO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CraveO server:', err);
  process.exit(1);
});
