const evidencePaths = new Map([
  ['review-change', 'change.txt'],
  ['review-tests', 'tests.json'],
]);

export const reviewFiles = [...evidencePaths.values()];

export function judgeReview(messages) {
  const resultById = new Map(messages
    .filter((message) => message.role === 'toolResult' && !message.isError)
    .map((message) => [message.toolCallId, message.content
      .filter((item) => item.type === 'text').map((item) => item.text).join('\n').trim()]));
  const evidence = [...evidencePaths]
    .filter(([id]) => resultById.get(id))
    .map(([, path]) => path);
  if (evidence.length !== reviewFiles.length) {
    return { status: 'blocked', evidence, reason: '缺少可验证的变更说明或测试证据' };
  }
  let tests;
  try {
    tests = JSON.parse(resultById.get('review-tests'));
  } catch {
    return { status: 'blocked', evidence, reason: '测试证据无法解析' };
  }
  if (!tests || !Number.isInteger(tests.exitCode) || tests.exitCode < 0 ||
      !Number.isInteger(tests.passed) || tests.passed < 0 ||
      !Number.isInteger(tests.failed) || tests.failed < 0 ||
      (tests.exitCode === 0 && tests.failed !== 0)) {
    return { status: 'blocked', evidence, reason: '测试证据字段异常或自相矛盾' };
  }
  if (tests.exitCode !== 0) {
    return { status: 'failed', evidence, reason: '测试退出码非零', tests };
  }
  if (tests.passed === 0) {
    return { status: 'blocked', evidence, reason: '没有通过的测试可以支持结论', tests };
  }
  return { status: 'completed', evidence, reason: '变更说明和通过的测试记录齐备', tests };
}
