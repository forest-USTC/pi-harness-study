import assert from 'node:assert/strict';
import { copyFile, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { caseDirs, openSession, readRequest, reply, runExercise, scriptModel } from '../runtime/lab.mjs';

await runExercise('s03', async ({ pi, runDir, record }) => {
  const id = 'branch-and-compact';
  const dirs = await caseDirs(runDir, id);
  const { cwd } = dirs;
  await copyFile(new URL('./fixtures/status.txt', import.meta.url), join(cwd, 'status.txt'));
  const manager = pi.SessionManager.create(cwd, join(runDir, 'sessions'));
  const open = (sessionManager, resources) => openSession(pi, {
    ...dirs, sessionManager, resources,
    settings: { compaction: { enabled: false, reserveTokens: 512, keepRecentTokens: 120 } },
  });

  const original = (await open(manager)).session;
  let branchPoint;
  try {
    scriptModel(original, [reply('共同约束：只读'), reply('旧分支结论')]);
    await original.prompt('只读查看教学样本。' + '共同约束。'.repeat(120));
    branchPoint = manager.getLeafId();
    await original.prompt('沿旧分支继续');
    record(id, 'original_branch', { leafId: manager.getLeafId() });
  } finally {
    original.dispose();
  }

  const file = manager.getSessionFile();
  const branched = pi.SessionManager.open(file);
  branched.branch(branchPoint);
  const { session } = await open(branched, {
    extensionFactories: [(api) => api.on('session_before_compact', (event) => ({
      compaction: {
        summary: '教学摘要：保留共同约束，只读。',
        firstKeptEntryId: event.preparation.firstKeptEntryId,
        tokensBefore: event.preparation.tokensBefore,
      },
    }))],
  });
  const off = session.subscribe((event) => {
    if (event.type === 'compaction_start' || event.type === 'compaction_end') record(id, event.type);
  });
  try {
    const requests = scriptModel(session, [readRequest('branch-read', 'status.txt'), reply('新分支结论'), reply('摘要后续问')]);
    await session.prompt('沿新分支读取状态。' + '保留当前分支内容。'.repeat(100));
    assert.ok(!JSON.stringify(requests[0]).includes('旧分支结论'));
    record(id, 'branch_selected', { sharedEntryId: branchPoint });
    await session.compact();
    await session.prompt('验证摘要和工具结果');
    const projected = requests.at(-1);
    const material = JSON.stringify(projected);
    assert.ok(material.includes('教学摘要：保留共同约束，只读。'));
    assert.ok(!material.includes('旧分支结论'));
    assert.ok(projected.some((message) => message.role === 'assistant' &&
      message.content.some((item) => item.type === 'toolCall' && item.id === 'branch-read')));
    assert.ok(projected.some((message) => message.role === 'toolResult' &&
      message.toolCallId === 'branch-read'));
    const persisted = await readFile(file, 'utf8');
    for (const text of ['旧分支结论', '新分支结论', '"type":"compaction"']) assert.ok(persisted.includes(text));
    const reopened = pi.SessionManager.open(file);
    assert.equal(reopened.getLeafId(), branched.getLeafId());
    record(id, 'session_reopened', { file: basename(file), entries: reopened.getEntries().length });
    return [{ id, persistedOriginalBranch: true, activeBranchOnly: true, toolPairPreserved: true, summarySource: 'extension-fixture' }];
  } finally {
    off();
    session.dispose();
  }
});
