import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readRequest, reply, runLab } from '../runtime/lab.mjs';

const readResult = 'fixture_status=ok';

export function runAgentLoop() {
  return runLab({
    id: 's01',
    scenarios: [
      {
        id: 'read-then-reply',
        prompt: '读取实验状态后回答。',
        prepare: (cwd) => copyFile(new URL('./fixtures/status.txt', import.meta.url), join(cwd, 'status.txt')),
        responses: [readRequest('status-read', 'status.txt'), reply('已读取实验状态')],
        expectedTool: { id: 'status-read', isError: false, text: readResult },
        expectedText: '已读取实验状态',
      },
      {
        id: 'reply-directly',
        prompt: '回复收到。',
        responses: [reply('收到')],
        expectedText: '收到',
      },
    ],
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runAgentLoop();
}
