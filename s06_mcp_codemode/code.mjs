import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { codemodeBinary, PI_VERSION } from '../runtime/pi-sdk.mjs';
import { caseDirs, openSession, reply, runExercise, scriptModel } from '../runtime/lab.mjs';
import {
  fixtureKey, fixtureModel, providerId, writeModelConfig,
} from '../s05_model_api/api-config.mjs';
import { startFixtureApi } from '../s05_model_api/fixtures/openai-server.mjs';

const exec = promisify(execFile);
const tool = 'mcp__fixture__get_status';
const expectedValue = 'mcp-fixture-status=ready';
const script = 'const found = await searchTools("get_status"); if (!found.length) throw new Error("fixture missing"); return await tools.' + tool + '({});';
const server = {
  command: process.execPath,
  args: [fileURLToPath(new URL('./fixtures/server.mjs', import.meta.url))],
};

async function configureMcp(agentDir, exposure) {
  await writeFile(join(agentDir, 'mcp.json'), JSON.stringify({
    mcpServers: {
      fixture: {
        ...server,
        exposure,
      },
    },
  }));
}

async function runDirectMcp({ pi, runDir, record }) {
  const id = 'sdk-direct-mcp';
  const dirs = await caseDirs(runDir, id);
  const { session } = await openSession(pi, {
    ...dirs, tools: null,
    settings: { defaultTools: [] },
    resources: { extensionFactories: [
      (api) => api.registerMcpServer('fixture', { ...server, exposure: 'direct' }),
      pi.createMcpExtension({
        startupWaitMs: 2500,
        loadConfig: () => ({ servers: [], errors: [] }),
        logPath: join(dirs.agentDir, 'mcp.log'),
      }),
    ] },
  });
  try {
    await session.bindExtensions({});
    const requests = scriptModel(session, [{
      content: [{ type: 'toolCall', id: 'direct-1', name: tool, arguments: {} }],
      stopReason: 'toolUse',
    }, reply('SDK 读取 MCP 样本')]);
    await session.prompt('通过直接公开的 MCP 工具读样本。');
    assert.equal(requests.length, 2);
    const result = requests[1].find((entry) => entry.role === 'toolResult');
    assert.equal(result?.isError, false, JSON.stringify(result?.content));
    assert.equal(result.toolCallId, 'direct-1');
    assert.ok(result.content.some(({ text }) => text?.includes(expectedValue)));
    record(id, 'mcp_result_returned', { tool, toolCallId: result.toolCallId });
    return { id, directExposure: true, modelRequests: requests.length };
  } finally {
    await session.extensionRunner.emit({ type: 'session_shutdown', reason: 'quit' });
    session.dispose();
  }
}

await runExercise('s06', async (lab) => {
  const { runDir, record } = lab;
  const id = 'codemode-mcp';
  const binary = await codemodeBinary();
  assert.equal((await exec(binary, ['--version'], { timeout: 5000 })).stdout.trim(), PI_VERSION);
  const direct = await runDirectMcp(lab);
  const dirs = await caseDirs(runDir, id);
  await configureMcp(dirs.agentDir, 'codemode');
  const local = await startFixtureApi({
    answerRequest(request, turn) {
      if (turn === 1) {
        const tools = request.tools.map((entry) => entry.function?.name);
        assert.ok(tools.includes('codemode'));
        assert.ok(!tools.includes(tool));
        record(id, 'codemode_declared', { directMcpTool: false });
        return {
          delta: { tool_calls: [{
            index: 0, id: 'codemode-1', type: 'function',
            function: { name: 'codemode', arguments: JSON.stringify({ code: script }) },
          }] },
          finish: 'tool_calls',
        };
      }
      assert.equal(turn, 2);
      const result = request.messages.find((entry) => entry.role === 'tool' && entry.tool_call_id === 'codemode-1');
      assert.ok(JSON.stringify(result).includes(expectedValue), JSON.stringify(result));
      record(id, 'mcp_result_returned', { parentToolCallId: result.tool_call_id });
      return { delta: { content: '已读取 MCP 样本' }, finish: 'stop' };
    },
  });
  try {
    await writeModelConfig(dirs.agentDir, local.baseUrl, [fixtureModel]);
    record(id, 'mcp_configured', { exposure: 'codemode' });
    const job = exec(binary, [
      '--offline', '--model', providerId + '/' + fixtureModel,
      '--no-session', '--no-skills', '--no-prompt-templates', '--no-context-files', '--no-approve',
      '--tools', 'codemode',
      '--mode', 'json', '--print', '通过 MCP 查看样本状态。',
    ], {
      cwd: dirs.cwd, timeout: 15_000,
      env: {
        PATH: process.env.PATH, PI_CODING_AGENT_DIR: dirs.agentDir,
        PI_OFFLINE: '1', PI_STUDY_LOOPBACK_KEY: fixtureKey,
      },
    });
    job.child.stdin.end();
    const { stdout } = await job;
    const events = stdout.trim().split('\n').map((line) => JSON.parse(line));
    const execution = events.find((entry) => entry.type === 'tool_execution_end' && entry.toolName === 'codemode');
    assert.equal(execution?.isError, false, JSON.stringify(execution?.result?.content));
    const nested = execution.result.details.calls;
    assert.ok(nested.some((call) => call.name === tool && call.id === 'codemode-1/1' && call.status === 'ok'));
    record(id, 'nested_call_audited', { tool, parentToolCallId: execution.toolCallId });
    assert.ok(events.some((entry) => entry.type === 'agent_settled' && !entry.aborted));
    record(id, 'agent_settled');
    assert.equal(local.requests.length, 2);
    return [direct, { id, directExposure: false, codemodeDiscoveredTool: true, nestedCallAudited: true, modelRequests: 2 }];
  } finally {
    await local.close();
  }
}, 'sdk-scripted-and-loopback-api');
