import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const providerId = 'study-api';
export const fixtureKey = 'local-teaching-key';
export const fixtureModel = 'study-fixture';
export const alternateModel = 'study-alternate';

export async function writeModelConfig(agentDir, baseUrl, modelIds) {
  const modelsPath = join(agentDir, 'models.json');
  const providers = {
    [providerId]: {
      baseUrl,
      api: 'openai-completions',
      apiKey: '$PI_STUDY_LOOPBACK_KEY',
      models: modelIds.map((id) => ({
        id, contextWindow: 16_384, maxTokens: 64, reasoning: false,
      })),
    },
  };
  await writeFile(modelsPath, JSON.stringify({ providers }, null, 2) + '\n', { mode: 0o600 });
  return modelsPath;
}

export async function compatibleModel(pi, agentDir, { baseUrl, key, modelIds }) {
  const modelsPath = await writeModelConfig(agentDir, baseUrl, modelIds);
  const modelRuntime = await pi.ModelRuntime.create({
    authPath: join(agentDir, 'auth.json'),
    modelsPath,
    allowModelNetwork: false,
    refreshOnCreate: false,
  });
  await modelRuntime.setRuntimeApiKey(providerId, key);
  const selectedModel = modelRuntime.getModel(providerId, modelIds[0]);
  assert.ok(selectedModel, '兼容 API 的模型配置未被 Pi 载入。');
  return { modelRuntime, selectedModel };
}

export function liveConfiguration(env) {
  const { PI_STUDY_API_BASE_URL: baseUrl, PI_STUDY_API_KEY: key, PI_STUDY_API_MODEL: modelId } = env;
  if (!baseUrl || !key || !modelId) {
    throw new Error('真实 API 模式需要 PI_STUDY_API_BASE_URL、PI_STUDY_API_KEY 和 PI_STUDY_API_MODEL。');
  }
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error('API 地址无效。');
  }
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error('API 地址应使用 HTTPS 或回环 HTTP，地址中不能含认证信息、查询串或片段。');
  }
  return { baseUrl: url.href.replace(/\/$/, ''), key, modelIds: [modelId] };
}
