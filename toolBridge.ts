import { routeToolCall } from './toolRouter';

export async function invokeTool(tool: string, payload: any) {
  return routeToolCall({ tool, payload });
}