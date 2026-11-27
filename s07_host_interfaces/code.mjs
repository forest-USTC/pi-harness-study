import assert from 'node:assert/strict';
import { spawn, execFile } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { piCli } from '../runtime/pi-sdk.mjs';
import { caseDirs, openSession, runExercise } from '../runtime/lab.mjs';
import { apiPrompt } from '../s05_model_api/api.mjs';
import {
  compatibleModel, fixtureKey, fixtureModel, providerId, writeModelConfig,
} from '../s05_model_api/api-config.mjs';
import { fixtureAnswer, startFixtureApi } from '../s05_model_api/fixtures/openai-server.mjs';

const exec = promisify(execFile);
const args = [
  piCli, '--offline', '--model', providerId + '/' + fixtureModel, '--no-session',
  '--no-extensions', '--no-skills', '--no-prompt-templates', '--no-context-files', '--no-approve', '--no-tools',
];
const flags = process.argv.slice(2);
const tui = flags.length === 1 && flags[0] === '--tui';
if (flags.length && !tui) throw new Error('用法：node run.mjs s07 [--tui]');
if (tui && (!process.stdin.isTTY || !process.stdout.isTTY)) throw new Error('请在交互式终端运行 --tui。');
const cliOptions = (dirs) => ({
  cwd: dirs.cwd,
  env: {
    PATH: process.env.PATH, PI_CODING_AGENT_DIR: dirs.agentDir,
    PI_OFFLINE: '1', PI_STUDY_LOOPBACK_KEY: fixtureKey,
  },
});

async function rpcPrompt(dirs, record) {
  const child = spawn(process.execPath, [...args, '--mode', 'rpc'], {
    ...cliOptions(dirs), timeout: 10_000, stdio: ['pipe', 'pipe', 'ignore'],
  });
  const closed = once(child, 'close');
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  let response;
  let outcome;
  let answer;
  child.stdin.on('error', () => {}); // Process closure is checked below.
  child.stdin.write(JSON.stringify({ id: 'lesson-prompt', type: 'prompt', message: apiPrompt }) + '\n');
  try {
    for await (const line of lines) {
      const event = JSON.parse(line);
      if (event.type === 'response' && event.id === 'lesson-prompt') {
        response = event.success && event.data.disposition;
        record('rpc', 'rpc_ack', { disposition: response });
        if (response !== 'started') child.stdin.end();
      }
      if (event.type === 'message_end' && event.message.role === 'assistant') {
        answer = event.message.content.filter(({ type }) => type === 'text').map(({ text }) => text).join('');
      }
      if (event.type === 'agent_settled') {
        outcome = event.aborted ? 'aborted' : 'settled';
        record('rpc', 'agent_settled', { outcome });
        child.stdin.end();
      }
    }
    const [code] = await closed;
    assert.equal(code, 0);
    assert.equal(response, 'started');
    assert.equal(outcome, 'settled');
    assert.equal(answer, fixtureAnswer);
  } finally {
    lines.close();
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
  }
}

await runExercise('s07', async ({ pi, runDir, record }) => {
  const local = await startFixtureApi();
  try {
    if (tui) {
      const dirs = await caseDirs(runDir, 'tui');
      await writeModelConfig(dirs.agentDir, local.baseUrl, [fixtureModel]);
      const options = cliOptions(dirs);
      options.env.TERM = process.env.TERM || 'xterm-256color';
      const child = spawn(process.execPath, [...args, apiPrompt], { ...options, stdio: 'inherit' });
      const [code, signal] = await once(child, 'close');
      if (code !== 0 && signal !== 'SIGINT') throw new Error('Pi TUI 未正常退出。');
      record('tui', 'tui_exit', { requestCount: local.requests.length });
      return [{ id: 'tui', outcome: 'exited', requestCount: local.requests.length }];
    }
    const sdkDirs = await caseDirs(runDir, 'sdk');
    const connection = await compatibleModel(pi, sdkDirs.agentDir, {
      baseUrl: local.baseUrl, key: fixtureKey, modelIds: [fixtureModel],
    });
    const { session } = await openSession(pi, { ...sdkDirs, ...connection, tools: [] });
    const off = session.subscribe((event) => {
      if (event.type === 'agent_settled') record('sdk', event.type, { aborted: event.aborted });
    });
    try {
      await session.prompt(apiPrompt);
      assert.equal(session.getLastAssistantText(), fixtureAnswer);
    } finally {
      off();
      session.dispose();
    }

    const jsonDirs = await caseDirs(runDir, 'json');
    await writeModelConfig(jsonDirs.agentDir, local.baseUrl, [fixtureModel]);
    const completed = exec(process.execPath, [...args, '--mode', 'json', '--print', apiPrompt], {
      ...cliOptions(jsonDirs), timeout: 10_000,
    });
    completed.child.stdin.end();
    const { stdout } = await completed;
    const events = stdout.trim().split('\n').map((line) => JSON.parse(line));
    assert.ok(events.some((event) => event.type === 'agent_settled' && !event.aborted));
    const message = events.findLast((event) => event.type === 'message_end' && event.message.role === 'assistant');
    assert.ok(message.message.content.some(({ text }) => text === fixtureAnswer));
    record('json', 'agent_settled', { eventCount: events.length });

    const rpcDirs = await caseDirs(runDir, 'rpc');
    await writeModelConfig(rpcDirs.agentDir, local.baseUrl, [fixtureModel]);
    await rpcPrompt(rpcDirs, record);
    assert.equal(local.requests.length, 3);
    return [
      { id: 'sdk', outcome: 'settled', answer: fixtureAnswer },
      { id: 'json', outcome: 'settled', answer: fixtureAnswer },
      { id: 'rpc', outcome: 'settled', answer: fixtureAnswer, correlatedAck: true },
    ];
  } finally {
    await local.close();
  }
}, 'loopback-api');
