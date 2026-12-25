
'use client'

import { Bot, User } from 'lucide-react'
import {
  isDynamicToolUIPart,
  isToolUIPart,
  type UIMessage,
} from 'ai'
import ReactMarkdown, { type Components } from 'react-markdown'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { ToolCall, type GenericToolPart, type RequestItem } from './tool-call'

interface ChatMessageProps {
  message: UIMessage
  timestamp?: Date
  // Requests returned by tools anywhere in the conversation, used to describe approvals.
  knownRequests: Map<string, RequestItem>
  onRespondToApproval: (approvalId: string, approved: boolean) => void
  onConfirmOnly: (approvalId: string) => void
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mb-1 mt-2 text-lg font-bold">{children}</h1>
  ),

  h2: ({ children }) => (
    <h2 className="mb-1 mt-2 text-base font-semibold">{children}</h2>
  ),

  h3: ({ children }) => (
    <h3 className="mb-0.5 mt-1.5 text-sm font-semibold">{children}</h3>
  ),

  ul: ({ children }) => (
    <ul className="list-inside list-disc space-y-0.5">{children}</ul>
  ),

  ol: ({ children }) => (
    <ol className="list-inside list-decimal space-y-0.5">{children}</ol>
  ),

  li: ({ children }) => <li className="ml-2">{children}</li>,

  strong: ({ children }) => (
    <strong className="font-semibold">{children}</strong>
  ),

  em: ({ children }) => <em className="italic">{children}</em>,

  // Handles the outer wrapper around code blocks.
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-lg bg-black/20 p-3 text-xs">
      {children}
    </pre>
  ),

  // Handles the actual code, both inline and block.
  code: ({ className, children, ...props }) => (
    <code
      className={cn(
        'rounded bg-black/20 px-1 py-0.5 text-xs',
        className
      )}
      {...props}
    >
      {children}
    </code>
  ),

  p: ({ children }) => <p className="mb-1 last:mb-0">{children}</p>,
}

export function ChatMessage({
  message,
  timestamp,
  knownRequests,
  onRespondToApproval,
  onConfirmOnly,
}: ChatMessageProps) {
  const isUser = message.role === 'user'

  const pendingApprovals = message.parts.filter(
    (part) => isToolUIPart(part) && part.state === 'approval-requested'
  ).length

  return (
    <div className={cn('flex gap-3', isUser && 'flex-row-reverse')}>
      {/* Avatar */}
      <Avatar className="mt-0.5 shrink-0">
        <AvatarFallback
          className={
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted'
          }
        >
          {isUser ? (
            <User className="size-4" />
          ) : (
            <Bot className="size-4" />
          )}
        </AvatarFallback>
      </Avatar>

      {/* Message content */}
      <div
        className={cn(
          'flex min-w-0 max-w-[85%] flex-col gap-2',
          isUser && 'items-end'
        )}
      >
        {message.parts.map((part, index) => {
          const key =
            'toolCallId' in part && typeof part.toolCallId === 'string'
              ? part.toolCallId
              : 'id' in part && typeof part.id === 'string'
                ? part.id
                : `${part.type}-${index}`

          // Text part
          if (part.type === 'text') {
            if (!part.text) return null

            return (
              <div
                key={key}
                className={cn(
                  'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                  isUser
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-foreground'
                )}
              >
                <ReactMarkdown components={markdownComponents}>
                  {part.text}
                </ReactMarkdown>
              </div>
            )
          }

          // Tool call part
          if (isToolUIPart(part) || isDynamicToolUIPart(part)) {
            return (
              <ToolCall
                key={key}
                part={part as unknown as GenericToolPart}
                onRespond={onRespondToApproval}
                onConfirmOnly={onConfirmOnly}
                knownRequests={knownRequests}
                pendingApprovals={pendingApprovals}
              />
            )
          }

          // Ignore unsupported part types
          return null
        })}

        {/* Timestamp */}
        {timestamp && (
          <span className="px-1 text-[11px] text-muted-foreground">
            {timestamp.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        )}
      </div>
    </div>
  )
}
