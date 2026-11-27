import { readFile, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function replayLesson(id) {
  const root = process.env.PI_STUDY_RUNS_DIR || fileURLToPath(new URL('../.runs/', import.meta.url));
  const directory = resolve(root, id);
  const runs = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const completed = [];
  for (const run of runs) {
    if (!run.isDirectory() || !run.name.startsWith('run-')) continue;
    const path = join(directory, run.name);
    try {
      const info = await stat(join(path, 'result.json'));
      completed.push({ path, time: info.mtimeMs });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  completed.sort((a, b) => b.time - a.time || a.path.localeCompare(b.path));
  if (!completed.length) throw new Error(`请先运行 node run.mjs ${id}，生成可回放的实验。`);
  const path = completed[0].path;
  console.log(path);
  const trace = await readFile(join(path, 'events.jsonl'), 'utf8');
  for (const line of trace.trim().split('\n').filter(Boolean)) {
    const { seq, case: scenario, type, ...details } = JSON.parse(line);
    const record = Object.keys(details).length ? ' ' + JSON.stringify(details) : '';
    console.log(`${String(seq).padStart(2, '0')}  ${scenario} · ${type}${record}`);
  }
}
