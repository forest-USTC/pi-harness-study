import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PI_VERSION, prepareCodemode, preparePi } from './runtime/pi-sdk.mjs';
import { replayLesson } from './runtime/replay.mjs';

const lessons = new Map([
  ['s01', { file: './s01_agent_loop/code.mjs', title: 'Agent Loop · 原生读取与会话事件' }],
  ['s02', { file: './s02_tool_boundary/code.mjs', title: '工具边界 · 扩展授权与审计' }],
  ['s03', { file: './s03_session_context/code.mjs', title: '会话 · 分支、持久化与压缩' }],
  ['s04', { file: './s04_resources/code.mjs', title: '资源 · 项目指令、技能、模板与扩展' }],
  ['s05', { file: './s05_model_api/code.mjs', title: '模型 API · 流式调用、切换、重试与取消' }],
  ['s06', { file: './s06_mcp_codemode/code.mjs', title: 'MCP · 本地服务器与 Codemode' }],
  ['s07', { file: './s07_host_interfaces/code.mjs', title: '宿主入口 · SDK、JSON、RPC 与 TUI' }],
  ['s08', { file: './s08_review_harness/code.mjs', title: '总装 · 本地变更检查助手' }],
]);

async function main([command = 'list', ...args]) {
  if (command === 'prepare' && args.length <= 1) {
    console.log(`Pi ${PI_VERSION} 已就绪\n${await preparePi(args[0])}`);
    return;
  }
  if (command === 'prepare-codemode' && args.length <= 1) {
    console.log(`Pi ${PI_VERSION} 独立发行版已就绪\n${await prepareCodemode(args[0])}`);
    return;
  }
  if (command === 'list' && args.length === 0) {
    console.log(`Pi Harness Study · SDK ${PI_VERSION}\n`);
    for (const [id, lesson] of lessons) console.log(`  ${id}  ${lesson.title}`);
    console.log('\n运行 node run.mjs <章节>，首次使用先运行 node run.mjs prepare。');
    console.log('S06 首次使用先运行 node run.mjs prepare-codemode。');
    console.log('运行 node run.mjs all 依次执行全部实验。');
    console.log('运行 node run.mjs replay <章节> 查看最近一次成功实验的事件。');
    return;
  }
  if (command === 'replay' && args.length === 1 && lessons.has(args[0])) {
    await replayLesson(args[0]);
    return;
  }
  if (command === 'all' && args.length === 0) {
    for (const id of lessons.keys()) {
      await main([id]);
      if (process.exitCode) break;
    }
    return;
  }
  const id = command === 'api' ? 's05' : command;
  const lesson = lessons.get(id);
  const live = id === 's05' && args.length === 1 && args[0] === '--live';
  const tui = id === 's07' && args.length === 1 && args[0] === '--tui';
  if (!lesson || (args.length && !live && !tui)) {
    throw new Error('用法：node run.mjs [list | prepare | prepare-codemode | all | s01–s08 | api [--live] | s07 --tui | replay <章节>]。');
  }
  const permittedEnv = ['PATH', 'TMPDIR', 'PI_STUDY_RUNS_DIR'];
  if (live) permittedEnv.push('PI_STUDY_API_BASE_URL', 'PI_STUDY_API_KEY', 'PI_STUDY_API_MODEL');
  if (tui) permittedEnv.push('TERM', 'COLORTERM');
  const env = Object.fromEntries(
    permittedEnv.flatMap((name) => (
      process.env[name] === undefined ? [] : [[name, process.env[name]]]
    )),
  );
  const entry = fileURLToPath(new URL(lesson.file, import.meta.url));
  const result = spawnSync(process.execPath, [entry, ...args], {
    env,
    stdio: 'inherit',
    ...(tui ? {} : { timeout: 30_000 }),
  });
  if (result.error) throw result.error;
  if (result.signal) throw new Error(`实验进程被 ${result.signal} 终止。`);
  process.exitCode = result.status;
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
