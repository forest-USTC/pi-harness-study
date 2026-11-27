import assert from 'node:assert/strict';
import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { caseDirs, openSession, readRequest, reply, runExercise, scriptModel } from '../runtime/lab.mjs';
import { readGate } from '../s02_tool_boundary/read-gate.mjs';
import { judgeReview, reviewFiles } from './review.mjs';

await runExercise('s08', async ({ pi, runDir, record }) => {
  const cases = [];
  for (const setup of [
    { id: 'passed-tests', fixture: 'passing.json', expected: 'completed' },
    { id: 'failed-tests', fixture: 'failing.json', expected: 'failed' },
    { id: 'missing-evidence', expected: 'blocked' },
    { id: 'invalid-evidence', fixture: 'invalid.json', expected: 'blocked' },
  ]) {
    const dirs = await caseDirs(runDir, setup.id);
    await copyFile(new URL('./fixtures/change.txt', import.meta.url), join(dirs.cwd, 'change.txt'));
    if (setup.fixture) {
      await copyFile(new URL('./fixtures/' + setup.fixture, import.meta.url), join(dirs.cwd, 'tests.json'));
    }
    let verdict;
    const { session } = await openSession(pi, {
      ...dirs,
      resources: {
        extensionFactories: [
          readGate(dirs.cwd, (type, details) => record(setup.id, type, details), reviewFiles),
          (api) => api.on('agent_before_settle', (event) => {
            verdict = judgeReview(event.context.contextMessages);
            record(setup.id, 'evidence_checked', verdict);
          }),
        ],
      },
    });
    const off = session.subscribe((event) => {
      if (event.type === 'agent_settled') record(setup.id, event.type, { aborted: event.aborted });
    });
    try {
      const requests = scriptModel(session, [
        readRequest('review-change', 'change.txt'),
        readRequest('review-tests', 'tests.json'),
        reply('模型已完成材料读取。'),
      ]);
      await session.prompt('核查本地变更说明和测试记录，给出结论。');
      assert.equal(requests.length, 3);
      assert.ok(verdict, '缺少宿主的证据判定');
      assert.equal(verdict.status, setup.expected);
      cases.push({ id: setup.id, ...verdict });
    } finally {
      off();
      session.dispose();
    }
  }
  return cases;
});
