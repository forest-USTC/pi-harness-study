import assert from 'node:assert/strict';
import { caseDirs, openSession } from '../runtime/lab.mjs';
import {
  alternateModel, compatibleModel, fixtureKey, fixtureModel, liveConfiguration, providerId,
} from './api-config.mjs';
import { fixtureAnswer, startFixtureApi } from './fixtures/openai-server.mjs';

export const apiPrompt = 'This is a connectivity check. Reply with a brief confirmation.';

export async function runApiCase({ pi, runDir, record }, { live, cancel = false }) {
  const id = live ? 'authorized-live-api' : cancel ? 'cancel-stream' : 'api-stream';
  const dirs = await caseDirs(runDir, id);
  const local = live ? undefined : await startFixtureApi({ holdStream: cancel });
  try {
    const config = live ? liveConfiguration(process.env) : {
      baseUrl: local.baseUrl, key: fixtureKey, modelIds: [fixtureModel, alternateModel],
    };
    const connection = await compatibleModel(pi, dirs.agentDir, config);
    const { session } = await openSession(pi, { ...dirs, ...connection, tools: [] });
    let chunks = 0;
    let wasAborted;
    let abort;
    const off = session.subscribe((event) => {
      if (event.type === 'message_update' && event.assistantMessageEvent?.type === 'text_delta') {
        chunks++;
        record(id, 'text_delta', { count: chunks });
        if (cancel && !abort) abort = session.abort();
      }
      if (event.type === 'agent_settled') {
        wasAborted = event.aborted;
        record(id, event.type, { aborted: wasAborted });
      }
    });
    try {
      record(id, 'model_resolved', { provider: providerId, mode: live ? 'https-or-local' : 'loopback' });
      if (!live && !cancel) {
        const alternate = connection.modelRuntime.getModel(providerId, alternateModel);
        await session.setModel(alternate);
        record(id, 'model_selected', { model: alternateModel });
      }
      const deadline = setTimeout(() => { abort ??= session.abort(); }, 15_000);
      try {
        await session.prompt(apiPrompt);
        if (abort) await abort;
      } finally {
        clearTimeout(deadline);
      }
      if (cancel) {
        assert.equal(wasAborted, true);
        assert.equal(local.requests.length, 1);
        assert.ok(chunks > 0);
        return { id, outcome: 'cancelled', chunks, requestCount: local.requests.length };
      }
      if (wasAborted || session.messages.at(-1)?.stopReason !== 'stop' || !session.getLastAssistantText()) {
        throw new Error('API 实验未收到完整文本。请检查模型 ID、接口授权、网络和响应协议。');
      }
      if (!live) {
        assert.equal(session.getLastAssistantText(), fixtureAnswer);
        assert.deepEqual(local.requests, [{ model: alternateModel, stream: true, authenticated: true }]);
        assert.ok(chunks >= 2);
      }
      return { id, outcome: 'completed', chunks,
        ...(live ? {} : { request: local.requests[0], answer: fixtureAnswer }) };
    } finally {
      off();
      session.dispose();
    }
  } finally {
    await local?.close();
  }
}
