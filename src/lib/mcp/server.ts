import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { AdminContext } from './auth'
import type { AnyToolDefinition } from './tools/types'
import { toToolFailure } from './errors'

export const createAdminMcpServer = (
  context: AdminContext,
  tools: AnyToolDefinition[]
): McpServer => {
  const server = new McpServer({
    name: 'timeOffer-admin-assistant',
    version: '1.0.0',
  })

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputShape },
      async (input: Record<string, unknown>): Promise<CallToolResult> => {
        const startedAt = Date.now()
        let result: unknown
        try {
          result = await tool.handler(context, input)
        } catch (error) {
          result = toToolFailure(error)
        }

        console.info('[admin-ai-tool]', {
          tool: tool.name,
          userId: context.userId,
          companyId: context.companyId,
          ms: Date.now() - startedAt,
          ok: (result as { success?: boolean }).success !== false,
        })

        return { content: [{ type: 'text' as const, text: JSON.stringify(result) }] }
      }
    )
  }

  return server
}
