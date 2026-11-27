import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPi } from './pi-sdk.mjs';

const zeroCost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
const model = {
  id: 'pi-study-scripted',
  name: 'Pi Study Scripted Model',
  api: 'openai-completions',
  provider: 'openai',
  baseUrl: 'https://fixture.invalid',
  reasoning: false,
  input: ['text'],
  cost: zeroCost,
  contextWindow: 16_384,
  maxTokens: 1_024,
};
const tracedEvents = new Set([
  'agent_start', 'turn_start', 'tool_execution_start', 'tool_execution_end',
  'turn_end', 'agent_end', 'agent_settled',
]);

export function reply(text) {
  return { content: [{ type: 'text', text }], stopReason: 'stop' };
}

export function readRequest(id, path) {
  const call = { type: 'toolCall', id, name: 'read', arguments: { path } };
  return { content: [call], stopReason: 'toolUse' };
}

function streamResponse({ content, stopReason, errorMessage }) {
  const message = {
    role: 'assistant',
    content,
    api: model.api,
    provider: model.provider,
    model: model.id,
    usage: { ...zeroCost, totalTokens: 0, cost: { ...zeroCost, total: 0 } },
    stopReason,
    errorMessage,
    timestamp: Date.now(),
  };
  return {
    async *[Symbol.asyncIterator]() {
      if (stopReason === 'error' || stopReason === 'aborted') {
        yield { type: 'error', reason: stopReason, error: message };
      } else {
        yield { type: 'done', reason: stopReason, message };
      }
    },
    async result() {
      return message;
    },
  };
}

export async function caseDirs(runDir, id) {
  const cwd = join(runDir, id, 'workspace');
  const agentDir = join(runDir, id, 'agent');
  await mkdir(cwd, { recursive: true });
  await mkdir(agentDir);
  return { cwd, agentDir };
}

export async function openSession(pi, {
  cwd, agentDir, settings, resources, sessionManager, modelRuntime, selectedModel, tools = ['read'],
}) {
  const settingsManager = pi.SettingsManager.inMemory({
    compaction: { enabled: false },
    retry: { enabled: false },
    ...settings,
  });
  const resourceLoader = new pi.DefaultResourceLoader({
    cwd,
    agentDir,
    settingsManager,
    noExtensions: true,
    noSkills: true,
    noPromptTemplates: true,
    noThemes: true,
    noContextFiles: true,
    systemPrompt: 'Local teaching fixture. Only inspect the supplied lesson data.',
    ...resources,
  });
  await resourceLoader.reload();
  if (!modelRuntime) {
    modelRuntime = await pi.ModelRuntime.create({
      authPath: join(agentDir, 'auth.json'),
      modelsPath: null,
      allowModelNetwork: false,
      refreshOnCreate: false,
    });
    await modelRuntime.setRuntimeApiKey(model.provider, 'pi-study-fixture-only');
  }
  const { session } = await pi.createAgentSession({
    cwd,
    agentDir,
    model: selectedModel ?? model,
    modelRuntime,
    settingsManager,
    resourceLoader,
    sessionManager: sessionManager ?? pi.SessionManager.inMemory(cwd),
    ...(tools === null ? {} : { tools }),
  });
  return { session, resourceLoader };
}

export function scriptModel(session, responses) {
  const requests = [];
  session.agent.streamFunction = (_model, context) => {
    requests.push(context.messages);
    const step = responses[requests.length - 1];
    assert.ok(step, '模型脚本已用完，循环仍在请求。');
    return streamResponse(typeof step === 'function' ? step(context) : step);
  };
  return requests;
}

async function runScenario(pi, runDir, scenario, record) {
  const { cwd, agentDir } = await caseDirs(runDir, scenario.id);
  await scenario.prepare?.(cwd);
  process.chdir(cwd);
  const { session } = await openSession(pi, {
    cwd, agentDir,
    resources: { extensionFactories: scenario.extension ? [scenario.extension(cwd, record)] : [] },
  });
  const requests = scriptModel(session, scenario.responses);
  const unsubscribe = session.subscribe((event) => {
    if (!tracedEvents.has(event.type)) return;
    const details = {};
    if ('toolName' in event) {
      details.tool = event.toolName;
      details.toolCallId = event.toolCallId;
    }
    if ('isError' in event) details.isError = event.isError;
    if ('aborted' in event) details.aborted = event.aborted;
    record(event.type, details);
  });
  try {
    assert.deepEqual(session.getActiveToolNames(), ['read']);
    await session.prompt(scenario.prompt);
    assert.equal(requests.length, scenario.responses.length);
    assert.equal(session.getLastAssistantText(), scenario.expectedText);
    assert.equal(session.messages.at(-1)?.stopReason, 'stop');
    const toolResults = requests.at(-1).filter((message) => message.role === 'toolResult');
    if (scenario.expectedTool) {
      const expected = scenario.expectedTool;
      assert.equal(toolResults.length, 1);
      assert.equal(toolResults[0].toolCallId, expected.id);
      assert.equal(toolResults[0].isError, expected.isError);
      const text = toolResults[0].content
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('\n');
      assert.ok(text.includes(expected.text), '工具结果缺少预期证据。');
      if (expected.forbiddenText) assert.ok(!text.includes(expected.forbiddenText), '工具结果含未授权样本。');
    } else {
      assert.equal(toolResults.length, 0);
    }
    return {
      id: scenario.id,
      modelRequests: requests.length,
      toolResults: toolResults.map(({ toolCallId, isError }) => ({ toolCallId, isError })),
      answer: session.getLastAssistantText(),
    };
  } finally {
    unsubscribe();
    session.dispose();
  }
}

export async function runExercise(id, execute, modelMode = 'scripted') {
  const defaultRunsDir = fileURLToPath(new URL('../.runs/', import.meta.url));
  const runsDir = resolve(process.env.PI_STUDY_RUNS_DIR || defaultRunsDir);
  const lessonDir = join(runsDir, id);
  await mkdir(lessonDir, { recursive: true });
  const runDir = await mkdtemp(join(lessonDir, 'run-'));
  const originalDir = process.cwd();
  const events = [];
  let result;
  try {
    process.chdir(runDir);
    process.env.PI_OFFLINE = '1';
    process.env.PI_CODING_AGENT_DIR = join(runDir, 'pi-config');
    const pi = await loadPi();
    const record = (caseId, type, details = {}) => {
      events.push({ seq: events.length + 1, case: caseId, type, ...details });
    };
    const cases = await execute({ pi, runDir, record });
    result = { lesson: id, piVersion: pi.VERSION, modelMode, runDir, cases };
  } finally {
    process.chdir(originalDir);
    const trace = events.map((event) => JSON.stringify(event)).join('\n');
    await writeFile(join(runDir, 'events.jsonl'), trace ? trace + '\n' : '');
  }
  const summary = JSON.stringify(result, null, 2);
  await writeFile(join(runDir, 'result.json'), summary + '\n');
  console.log(summary);
  return result;
}

export function runLab(lesson) {
  return runExercise(lesson.id, async ({ pi, runDir, record }) => {
    const cases = [];
    for (const scenario of lesson.scenarios) {
      const boundaries = [];
      cases.push(await runScenario(pi, runDir, scenario, (type, details) => {
        record(scenario.id, type, details);
        if (type === 'agent_end' || type === 'agent_settled') boundaries.push({ type, ...details });
      }));
      assert.deepEqual(boundaries.map(({ type }) => type), ['agent_end', 'agent_settled']);
      assert.equal(boundaries[1].aborted, false);
    }
    return cases;
  });
}
