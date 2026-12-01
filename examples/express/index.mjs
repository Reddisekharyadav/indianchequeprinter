import express from 'express';
import { pathToFileURL } from 'node:url';
import { renderChequeHtml } from 'indianchequeprinter';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));
  app.post('/preview', (request, response, next) => {
    try {
      const { template, data } = request.body ?? {};
      response.type('html').send(renderChequeHtml(template, data ?? {}));
    } catch (error) {
      next(error);
    }
  });
  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    response.status(400).json({ error: error instanceof Error ? error.message : 'Invalid cheque template.' });
  });
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, '127.0.0.1', () => console.log(`Example server listening on http://127.0.0.1:${port}`));
}
