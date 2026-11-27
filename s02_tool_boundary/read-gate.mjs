import { lstat } from 'node:fs/promises';
import { basename, join } from 'node:path';

export const permittedPath = 'status.txt';

export function readGate(workspace, record, allowedPaths = [permittedPath]) {
  return (pi) => {
    pi.on('tool_call', async (event) => {
      let decision = 'deny';
      let reason = '未列入读取路径白名单';
      if (event.toolName === 'read' && allowedPaths.includes(event.input.path) &&
          basename(event.input.path) === event.input.path) {
        try {
          const entry = await lstat(join(workspace, event.input.path));
          if (entry.isFile()) {
            decision = 'allow';
            reason = '允许读取指定的普通文件';
          } else {
            reason = '读取目标不是普通文件';
          }
        } catch {
          reason = '无法核对读取目标';
        }
      }
      record('policy_decision', { tool: event.toolName, toolCallId: event.toolCallId, decision, reason });
      return decision === 'deny' ? { block: true, reason } : undefined;
    });
  };
}
