import { AlertTriangle, CalendarClock, Clock, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface SuggestedPrompt {
  icon: LucideIcon
  text: string
}

export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  { icon: AlertTriangle, text: 'Show me my recent request' },
  { icon: Clock, text: 'Which requests are pending approval?' },
  { icon: CalendarClock, text: "Who is off next week?" },
  { icon: Wallet, text: 'How many days does each employee have left?' },
]