import { toolRegistry } from './toolRegistry';

export async function routeToolCall(req: { tool: string; payload: any }) {
  const handler = toolRegistry[req.tool];
  if (!handler) throw new Error(`TOOL_NOT_FOUND: ${req.tool}`);
  return handler(req.payload);
}