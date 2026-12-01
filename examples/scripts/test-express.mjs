import assert from 'node:assert/strict';
import { createApp } from '../express/index.mjs';

const server = createApp().listen(0, '127.0.0.1');
try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/preview`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      template: {
        id: 'express-test',
        name: 'Measured test',
        widthMm: 203,
        heightMm: 92,
        fields: [{ id: 'payee', kind: 'text', dataKey: 'payee', xMm: 10, yMm: 10 }],
      },
      data: { payee: '<img src=x onerror=alert(1)>' },
    }),
  });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /&lt;img src=x onerror=alert\(1\)&gt;/);
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
