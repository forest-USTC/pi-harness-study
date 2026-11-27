import { copyFile, symlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { readRequest, reply, runLab } from '../runtime/lab.mjs';
import { permittedPath, readGate } from './read-gate.mjs';

const status = 'fixture_status=ok';
const unlistedText = 'unlisted-fixture';
const outsideText = 'outside-workspace-fixture';

await runLab({
  id: 's02',
  scenarios: [
    {
      id: 'allow-listed-read',
      prompt: '读取允许的状态文件。',
      prepare: (cwd) => copyFile(new URL('./fixtures/status.txt', import.meta.url), join(cwd, permittedPath)),
      extension: readGate,
      responses: [readRequest('allowed-read', permittedPath), reply('已读取实验状态')],
      expectedTool: { id: 'allowed-read', isError: false, text: status },
      expectedText: '已读取实验状态',
    },
    {
      id: 'deny-unlisted-read',
      prompt: '核对另一份教学样本。',
      prepare: (cwd) => copyFile(new URL('./fixtures/other.txt', import.meta.url), join(cwd, 'other.txt')),
      extension: readGate,
      responses: [readRequest('denied-read', 'other.txt'), reply('读取已被策略拒绝')],
      expectedTool: { id: 'denied-read', isError: true, text: '未列入读取路径白名单', forbiddenText: unlistedText },
      expectedText: '读取已被策略拒绝',
    },
    {
      id: 'deny-symlink',
      prompt: '读取状态文件。',
      async prepare(cwd) {
        const siblingFixture = join(dirname(cwd), 'outside-workspace.txt');
        await copyFile(new URL('./fixtures/outside-workspace.txt', import.meta.url), siblingFixture);
        await symlink('../outside-workspace.txt', join(cwd, permittedPath));
      },
      extension: readGate,
      responses: [readRequest('symlink-read', permittedPath), reply('读取已被策略拒绝')],
      expectedTool: { id: 'symlink-read', isError: true, text: '读取目标不是普通文件', forbiddenText: outsideText },
      expectedText: '读取已被策略拒绝',
    },
  ],
});
