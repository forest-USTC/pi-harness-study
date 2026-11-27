import assert from 'node:assert/strict';
import { cp } from 'node:fs/promises';
import { join } from 'node:path';
import { caseDirs, openSession, reply, runExercise, scriptModel } from '../runtime/lab.mjs';

await runExercise('s04', async ({ pi, runDir, record }) => {
  const id = 'discover-and-load';
  const dirs = await caseDirs(runDir, id);
  const { cwd } = dirs;
  await cp(new URL('./fixtures/project/', import.meta.url), cwd, { recursive: true });
  const { session, resourceLoader } = await openSession(pi, {
    ...dirs,
    tools: ['read'],
    resources: {
      noContextFiles: false,
      noSkills: false,
      noPromptTemplates: false,
      // Limit context discovery to the teaching project's own instructions.
      agentsFilesOverride: ({ agentsFiles }) => ({
        agentsFiles: agentsFiles.filter(({ path }) => path === join(cwd, 'AGENTS.md')),
      }),
      extensionFactories: [(api) => api.on('before_agent_start', () => {
        record(id, 'before_agent_start');
        return { message: { customType: 'study-note', content: 'LAB_RUNTIME_NOTICE', display: false } };
      })],
    },
  });
  try {
    const { skills } = resourceLoader.getSkills();
    const { prompts } = resourceLoader.getPrompts();
    assert.ok(skills.some(({ name }) => name === 'check-status'));
    assert.ok(prompts.some(({ name }) => name === 'inspect-status'));
    record(id, 'resources_discovered', { skill: 'check-status', template: 'inspect-status' });
    const requests = scriptModel(session, [reply('模板已加载'), reply('技能已加载')]);
    await session.prompt('/inspect-status');
    const template = JSON.stringify(requests[0]);
    for (const token of ['LAB_PROJECT_INSTRUCTIONS', 'LAB_TEMPLATE_PAYLOAD', 'LAB_RUNTIME_NOTICE', 'check-status']) {
      assert.ok(template.includes(token), token);
    }
    assert.ok(!template.includes('LAB_SKILL_FULL_PAYLOAD'));
    record(id, 'template_expanded');
    await session.prompt('/skill:check-status');
    assert.ok(JSON.stringify(requests[1]).includes('LAB_SKILL_FULL_PAYLOAD'));
    record(id, 'skill_expanded');
    return [{ id, instructionLoaded: true, templateExpanded: true, fullSkillLoadedOnDemand: true, extensionRan: true }];
  } finally {
    session.dispose();
  }
});
