import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { lstat, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { fixtureKey, fixtureModel } from '../s05_model_api/api-config.mjs';
import { startFixtureApi } from '../s05_model_api/fixtures/openai-server.mjs';

const exec = promisify(execFile);
const launcher = fileURLToPath(new URL('../run.mjs', import.meta.url));

async function testDirectory(t) {
  const dir = await mkdtemp(join(tmpdir(), 'pi-study-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function runLesson(id, dir, args = [], extraEnv = {}) {
  const { stdout } = await exec(process.execPath, [launcher, id, ...args], {
    cwd: dir,
    env: { PATH: process.env.PATH, PI_STUDY_RUNS_DIR: dir, ...extraEnv },
    timeout: 35_000,
  });
  const result = JSON.parse(stdout);
  const stored = JSON.parse(await readFile(join(result.runDir, 'result.json'), 'utf8'));
  assert.deepEqual(stored, result);
  const trace = await readFile(join(result.runDir, 'events.jsonl'), 'utf8');
  const events = trace.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(events.map(({ seq }) => seq), Array.from({ length: events.length }, (_, i) => i + 1));
  return { ...result, events };
}

test('统一入口列出可运行章节，并拒绝未知章节', async () => {
  const { stdout } = await exec(process.execPath, [launcher, 'list']);
  assert.match(stdout, /s01.*Agent Loop/);
  assert.match(stdout, /s02.*工具边界/);
  const ids = [...stdout.matchAll(/^  (s\d\d) /gm)].map((match) => match[1]);
  assert.deepEqual(ids, Array.from({ length: 8 }, (_, index) => 's0' + (index + 1)));
  await assert.rejects(exec(process.execPath, [launcher, 's09']), { code: 1 });
});

test('S01 证明原生工具的回填和无工具结束路径', async (t) => {
  const { cases, events, piVersion, modelMode } = await runLesson('s01', await testDirectory(t));
  assert.equal(piVersion, '1.6.1');
  assert.equal(modelMode, 'scripted');
  assert.deepEqual(cases.map(({ modelRequests }) => modelRequests), [2, 1]);
  assert.deepEqual(cases.map(({ toolResults }) => toolResults), [[{ toolCallId: 'status-read', isError: false }], []]);
  const readEvents = events.filter((event) => event.case === cases[0].id);
  assert.deepEqual(readEvents.map(({ type }) => type), [
    'agent_start', 'turn_start', 'tool_execution_start', 'tool_execution_end',
    'turn_end', 'turn_start', 'turn_end', 'agent_end', 'agent_settled',
  ]);
  const replyEvents = events.filter((event) => event.case === cases[1].id);
  assert.deepEqual(replyEvents.map(({ type }) => type), [
    'agent_start', 'turn_start', 'turn_end', 'agent_end', 'agent_settled',
  ]);
});

test('S02 同一 SDK 工具经扩展允许或阻止，结果和审计 ID 匹配', async (t) => {
  const { cases, events } = await runLesson('s02', await testDirectory(t));
  const decisions = events.filter(({ type }) => type === 'policy_decision');
  assert.deepEqual(decisions.map(({ decision }) => decision), ['allow', 'deny', 'deny']);
  assert.deepEqual(cases.map(({ toolResults }) => toolResults[0].isError), [false, true, true]);
  for (const [i, decision] of decisions.entries()) {
    const toolResult = cases[i].toolResults[0];
    assert.equal(decision.toolCallId, toolResult.toolCallId);
    const end = events.find(({ type, toolCallId }) =>
      type === 'tool_execution_end' && toolCallId === decision.toolCallId);
    assert.equal(end.isError, toolResult.isError);
    assert.ok(end.seq > decision.seq);
  }
});

test('并发重跑、章节和场景各有独立工作目录', async (t) => {
  const dir = await testDirectory(t);
  const [first, repeated, policy] = await Promise.all([
    runLesson('s01', dir), runLesson('s01', dir), runLesson('s02', dir),
  ]);
  assert.notEqual(first.runDir, repeated.runDir);
  assert.equal(dirname(first.runDir), join(dir, 's01'));
  assert.equal(dirname(policy.runDir), join(dir, 's02'));
  const firstPath = join(first.runDir, 'read-then-reply', 'workspace', 'status.txt');
  const repeatedPath = join(repeated.runDir, 'read-then-reply', 'workspace', 'status.txt');
  const policyPath = join(policy.runDir, 'allow-listed-read', 'workspace', 'status.txt');
  await writeFile(firstPath, 'isolation-marker\n');
  assert.equal(await readFile(repeatedPath, 'utf8'), 'fixture_status=ok\n');
  assert.equal(await readFile(policyPath, 'utf8'), 'fixture_status=ok\n');
  assert.ok((await lstat(join(policy.runDir, 'deny-symlink', 'workspace', 'status.txt'))).isSymbolicLink());
  await assert.rejects(lstat(join(first.runDir, 'reply-directly', 'workspace', 'status.txt')), { code: 'ENOENT' });
  for (const result of [first, repeated, policy]) {
    for (const { id } of result.cases) {
      assert.ok((await lstat(join(result.runDir, id, 'agent'))).isDirectory());
    }
  }
});

test('S03 保留历史分支，压缩后实际请求仍含工具配对', async (t) => {
  const { cases, events, runDir } = await runLesson('s03', await testDirectory(t));
  assert.equal(cases[0].persistedOriginalBranch, true);
  assert.equal(cases[0].activeBranchOnly, true);
  assert.equal(cases[0].toolPairPreserved, true);
  assert.deepEqual(events.map(({ type }) => type), [
    'original_branch', 'branch_selected', 'compaction_start', 'compaction_end', 'session_reopened',
  ]);
  const file = events.at(-1).file;
  const jsonl = await readFile(join(runDir, 'sessions', file), 'utf8');
  const entries = jsonl.trim().split('\n').map((line) => JSON.parse(line));
  assert.ok(entries.some(({ type }) => type === 'compaction'));
});

test('S04 发现项目资源并按需载入技能全文', async (t) => {
  const { cases, events } = await runLesson('s04', await testDirectory(t));
  assert.equal(cases[0].instructionLoaded, true);
  assert.equal(cases[0].fullSkillLoadedOnDemand, true);
  assert.deepEqual(events.map(({ type }) => type), [
    'resources_discovered', 'before_agent_start', 'template_expanded', 'before_agent_start', 'skill_expanded',
  ]);
});

test('S05 经真实回环 HTTP 接收增量、取消流并验证会话重试', async (t) => {
  const { cases, events } = await runLesson('s05', await testDirectory(t));
  assert.deepEqual(cases.map(({ outcome }) => outcome), ['completed', 'cancelled', 'recovered']);
  assert.equal(cases[0].request.authenticated, true);
  assert.equal(cases[0].request.stream, true);
  assert.equal(cases[1].requestCount, 1);
  assert.equal(cases[2].modelRequests, 2);
  assert.deepEqual(events.filter((event) => event.case === 'retry-and-settle').map(({ type }) => type),
    ['auto_retry_start', 'auto_retry_end', 'agent_settled']);
});

test('API 显式接入模式从环境取得凭据并只保存元数据', async (t) => {
  const dir = await testDirectory(t);
  const local = await startFixtureApi();
  t.after(() => local.close());
  const { cases, modelMode, runDir } = await runLesson('api', dir, ['--live'], {
    PI_STUDY_API_BASE_URL: local.baseUrl, PI_STUDY_API_KEY: fixtureKey, PI_STUDY_API_MODEL: fixtureModel,
  });
  assert.equal(modelMode, 'live-api');
  assert.equal(cases[0].outcome, 'completed');
  assert.equal(cases[0].answer, undefined);
  assert.deepEqual(local.requests, [{ model: fixtureModel, stream: true, authenticated: true }]);
  const configDir = join(runDir, 'authorized-live-api', 'agent');
  for (const file of await readdir(configDir)) {
    const entry = join(configDir, file);
    if (!(await lstat(entry)).isFile()) continue;
    assert.ok(!(await readFile(entry, 'utf8')).includes(fixtureKey));
  }
  assert.ok(!(await readFile(join(runDir, 'events.jsonl'), 'utf8')).includes(fixtureKey));
});

test('S06 核对 SDK MCP 直接调用与 Codemode 嵌套调用', async (t) => {
  const { cases, events } = await runLesson('s06', await testDirectory(t));
  assert.deepEqual(cases.map(({ directExposure }) => directExposure), [true, false]);
  assert.equal(cases[1].nestedCallAudited, true);
  assert.equal(events.find(({ type }) => type === 'nested_call_audited').parentToolCallId, 'codemode-1');
});

test('S07 SDK、JSON 与 RPC 的回环答复一致，ACK 先于结算', async (t) => {
  const { cases, events } = await runLesson('s07', await testDirectory(t));
  assert.deepEqual(cases.map(({ id }) => id), ['sdk', 'json', 'rpc']);
  assert.equal(new Set(cases.map(({ answer }) => answer)).size, 1);
  assert.deepEqual(events.filter((event) => event.case === 'rpc').map(({ type }) => type),
    ['rpc_ack', 'agent_settled']);
});

test('S08 总装按证据给出四种场景结论且可回放', async (t) => {
  const dir = await testDirectory(t);
  const { cases, events } = await runLesson('s08', dir);
  assert.deepEqual(cases.map(({ status }) => status), ['completed', 'failed', 'blocked', 'blocked']);
  assert.deepEqual(cases.find(({ id }) => id === 'missing-evidence').evidence, ['change.txt']);
  const decisions = events.filter(({ type }) => type === 'evidence_checked');
  assert.deepEqual(decisions.map(({ status }) => status), cases.map(({ status }) => status));
  for (const decision of decisions) {
    assert.ok(decision.seq < events.find((event) => event.case === decision.case &&
      event.type === 'agent_settled').seq);
  }
  const { stdout } = await exec(process.execPath, [launcher, 'replay', 's08'], {
    env: { PATH: process.env.PATH, PI_STUDY_RUNS_DIR: dir },
  });
  assert.match(stdout, /invalid-evidence · evidence_checked/);
});

test('8 课和 API 模块的 PNG 都能从课程目录读取', async () => {
  const assets = await readFile(new URL('../diagrams/sources/flows.json', import.meta.url), 'utf8');
  const diagrams = Object.entries(JSON.parse(assets));
  assert.equal(diagrams.length, 9);
  for (const [id, { folder }] of diagrams) {
    const file = id === 'api' ? 'api-integration.png' : 'flow.png';
    const png = await readFile(new URL('../' + folder + '/images/' + file, import.meta.url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 960]);
  }
});
