import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createMCPClient } from '@ai-sdk/mcp'
import { z } from 'zod'
import type { ToolSet } from 'ai'
import { createAdminMcpServer } from './server'
import { getTools } from './tools'
import type { AdminContext } from './auth'

export interface AdminMcpSession {
  tools: ToolSet
  close: () => Promise<void>
}

export async function createAdminMcpSession(
  context: AdminContext,
  { allowMutations }: { allowMutations: boolean }
): Promise<AdminMcpSession> {
  const toolDefinitions = getTools(allowMutations)
  const server = createAdminMcpServer(context, toolDefinitions)
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair()

  let client: Awaited<ReturnType<typeof createMCPClient>> | undefined
  let closed = false

  const close = async () => {
    if (closed) return
    closed = true
    await Promise.allSettled([client?.close(), server.close()])
  }

  try {
    await server.connect(serverTransport)
    client = await createMCPClient({ transport: clientTransport })

    const schemas = Object.fromEntries(
      toolDefinitions.map((tool) => [
        tool.name,
        { inputSchema: z.object(tool.inputShape), outputSchema: tool.outputSchema },
      ])
    )

    const mcpTools = (await client.tools({ schemas })) as ToolSet
    const approvalRequired = new Set(
      toolDefinitions.filter((tool) => tool.requiresApproval).map((tool) => tool.name)
    )

    // The approval gate lives in streamText, on the server, not in the UI.
    const tools = Object.fromEntries(
      Object.entries(mcpTools).map(([name, tool]) => [
        name,
        approvalRequired.has(name) ? { ...tool, needsApproval: true } : tool,
      ])
    ) as ToolSet

    return { tools, close }
  } catch (error) {
    await close()
    throw error
  }
}
