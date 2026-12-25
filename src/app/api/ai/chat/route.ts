import {
  streamText,
  convertToModelMessages,
  stepCountIs,
  createUIMessageStreamResponse,
  type UIMessage,
} from 'ai'
import { z } from 'zod'

import { createAdminMcpSession } from '@/lib/mcp/client'
import { buildAdminAssistantSystemPrompt } from '@/lib/mcp/system-prompt'
import { adminAssistantModel } from '@/lib/mcp/model'
import { getAdminMcpContext } from '@/lib/mcp/auth'
import { rateLimit } from '@/lib/rate-limit'

export const maxDuration = 60

const MAX_MESSAGES = 60

// Clients may only send user/assistant messages, never a `system` message.
const requestBodySchema = z.object({
  messages: z
    .array(
      z
        .object({
          id: z.string(),
          role: z.enum(['user', 'assistant']),
          parts: z.array(z.object({ type: z.string() }).passthrough()),
        })
        .passthrough()
    )
    .min(1)
    .max(MAX_MESSAGES),
})

// Approvals are HMAC-signed with this secret so a client cannot forge one.
// In production it must be set; in development a per-process secret is used so
// the flow works without setup.
function getApprovalSecret(): string | undefined {
  if (process.env.AI_APPROVAL_SECRET) return process.env.AI_APPROVAL_SECRET
  if (process.env.NODE_ENV === 'production') return undefined

  const globalWithSecret = globalThis as { __devApprovalSecret?: string }
  globalWithSecret.__devApprovalSecret ??= crypto.randomUUID()
  return globalWithSecret.__devApprovalSecret
}

export async function POST(req: Request) {
  let context

  try {
    context = await getAdminMcpContext()
  } catch (error) {
    console.warn('[admin-ai] Admin auth failed:', error instanceof Error ? error.message : error)
    return Response.json(
      { error: 'Unauthorized. Only company admins can use the Admin AI assistant.' },
      { status: 403 }
    )
  }

  const limit = rateLimit(`admin-ai:${context.userId}`, { limit: 20, windowMs: 60_000 })
  if (!limit.allowed) {
    return Response.json(
      { error: 'Too many requests. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    )
  }

  let messages: UIMessage[]
  try {
    messages = requestBodySchema.parse(await req.json()).messages as UIMessage[]
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  // Without a secret, tools that change data are not offered to the model at all.
  const approvalSecret = getApprovalSecret()
  if (!approvalSecret) {
    console.warn('[admin-ai] AI_APPROVAL_SECRET is not set. Approve/reject tools are disabled.')
  }

  const session = await createAdminMcpSession(context, { allowMutations: Boolean(approvalSecret) })

  try {
    const modelMessages = await convertToModelMessages(messages)

    const result = streamText({
      model: adminAssistantModel,
      system: buildAdminAssistantSystemPrompt(context, { mutationsEnabled: Boolean(approvalSecret) }),
      messages: modelMessages,
      tools: session.tools,
      stopWhen: stepCountIs(8),
      experimental_toolApprovalSecret: approvalSecret,
      onFinish: async ({ steps, totalUsage }) => {
        console.info('[admin-ai-chat]', {
          userId: context.userId,
          steps: steps.length,
          usage: totalUsage,
        })
        await session.close()
      },
      onError: async () => {
        await session.close()
      },
      onAbort: async () => {
        await session.close()
      },
    })

    return createUIMessageStreamResponse({
      stream: result.toUIMessageStream({
        onError: (error) => {
          console.error('[admin-ai-chat-error]', error)
          return 'The assistant ran into a problem. Please try again.'
        },
      }),
    })
  } catch (error) {
    await session.close()
    throw error
  }
}
