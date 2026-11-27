import assert from 'node:assert/strict';
import { caseDirs, openSession, reply, runExercise, scriptModel } from '../runtime/lab.mjs';
import { runApiCase } from './api.mjs';

const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--live') || args.length > 1) throw new Error('用法：node run.mjs s05 [--live]');
const live = args.includes('--live');

await runExercise('s05', async (lab) => {
  if (live) return [await runApiCase(lab, { live: true })];
  const completed = await runApiCase(lab, { live: false });
  const cancelled = await runApiCase(lab, { live: false, cancel: true });
  const id = 'retry-and-settle';
  const dirs = await caseDirs(lab.runDir, id);
  const { session } = await openSession(lab.pi, {
    ...dirs, tools: [],
    settings: { retry: { enabled: true, maxRetries: 1, baseDelayMs: 1 } },
  });
  const seen = [];
  const off = session.subscribe((event) => {
    if (!['auto_retry_start', 'auto_retry_end', 'agent_settled'].includes(event.type)) return;
    seen.push(event.type);
    lab.record(id, event.type, {
      ...(event.attempt === undefined ? {} : { attempt: event.attempt }),
      ...(event.success === undefined ? {} : { success: event.success }),
    });
  });
  try {
    const requests = scriptModel(session, [
      { content: [], stopReason: 'error', errorMessage: 'overloaded_error' },
      reply('recovered'),
    ]);
    await session.prompt('恢复演练');
    assert.equal(requests.length, 2);
    assert.equal(session.getLastAssistantText(), 'recovered');
    assert.deepEqual(seen, ['auto_retry_start', 'auto_retry_end', 'agent_settled']);
    return [completed, cancelled, { id, outcome: 'recovered', modelRequests: requests.length }];
  } finally {
    off();
    session.dispose();
  }
}, live ? 'live-api' : 'loopback-api-and-scripted-retry');
