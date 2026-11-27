import { createInterface } from 'node:readline';

const tools = [{
  name: 'get_status',
  description: 'Get the fixed status of the teaching fixture.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true },
}];

const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of input) {
  const request = JSON.parse(line);
  if (request.id === undefined) continue;
  const respond = (fields) => process.stdout.write(JSON.stringify({
    jsonrpc: '2.0', id: request.id, ...fields,
  }) + '\n');
  switch (request.method) {
    case 'initialize':
      respond({ result: {
        protocolVersion: request.params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'pi-course-fixture', version: '1.0.0' },
      } });
      break;
    case 'ping':
      respond({ result: {} });
      break;
    case 'tools/list':
      respond({ result: { tools } });
      break;
    case 'tools/call':
      if (request.params.name !== 'get_status') {
        respond({ error: { code: -32602, message: 'Unknown fixture tool' } });
      } else {
        respond({ result: { content: [{ type: 'text', text: 'mcp-fixture-status=ready' }] } });
      }
      break;
    default:
      respond({ error: { code: -32601, message: 'Method not found' } });
  }
}
