import { employeeTools } from './employee'
import { requestTools } from './request'
import type { AnyToolDefinition } from './types'

export const allTools: AnyToolDefinition[] = [...requestTools, ...employeeTools]

// Tools that change data are only exposed when mutations are enabled for the session.
export function getTools(allowMutations: boolean): AnyToolDefinition[] {
  return allowMutations ? allTools : allTools.filter((tool) => !tool.requiresApproval)
}
