import { createServer } from 'node:http';
import { fixtureKey } from '../api-config.mjs';

export const fixtureAnswer = 'API fixture ready';

export async function startFixtureApi({ holdStream = false, answerRequest } = {}) {
  const requests = [];
  const server = createServer(async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
      res.writeHead(404).end();
      return;
    }
    if (req.headers.authorization !== 'Bearer ' + fixtureKey) {
      res.writeHead(401, { 'content-type': 'application/json' }).end('{"error":{"message":"Invalid fixture credential"}}');
      return;
    }
    try {
      let body = '';
      for await (const part of req) body += part;
      const request = JSON.parse(body);
      const { model, stream } = request;
      requests.push({ model, stream, authenticated: true });
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      const chunk = (delta, finish_reason = null) => {
        const data = {
          id: 'chatcmpl-study', object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000), model,
          choices: [{ index: 0, delta, finish_reason }],
        };
        res.write('data: ' + JSON.stringify(data) + '\n\n');
      };
      if (answerRequest) {
        const { delta, finish } = answerRequest(request, requests.length);
        chunk({ role: 'assistant', ...delta });
        chunk({}, finish);
        res.end('data: [DONE]\n\n');
        return;
      }
      chunk({ role: 'assistant', content: 'API fixture ' });
      if (holdStream) return;
      await new Promise((done) => setImmediate(done));
      if (res.destroyed) return;
      chunk({ content: 'ready' });
      chunk({}, 'stop');
      res.end('data: [DONE]\n\n');
    } catch {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    }
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  return {
    baseUrl: 'http://127.0.0.1:' + server.address().port + '/v1',
    requests,
    async close() {
      const closed = new Promise((done, fail) => server.close((error) => error ? fail(error) : done()));
      server.closeAllConnections();
      await closed;
    },
  };
}
