import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ default: {} }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { createAdminMcpSession } from './client'

const context = {
  userId: 'admin-1',
  clerkId: 'clerk-1',
  companyId: 'company-1',
  email: 'admin@example.com',
  name: 'Admin',
}

describe('createAdminMcpSession', () => {
  it('requires approval for tools that change data and not for read tools', async () => {
    const session = await createAdminMcpSession(context, { allowMutations: true })

    try {
      expect(session.tools.approve_request.needsApproval).toBe(true)
      expect(session.tools.reject_request.needsApproval).toBe(true)
      expect(session.tools.search_request.needsApproval).toBeUndefined()
    } finally {
      await session.close()
    }
  })

  it('does not expose tools that change data when mutations are disabled', async () => {
    const session = await createAdminMcpSession(context, { allowMutations: false })

    try {
      expect(Object.keys(session.tools)).toContain('search_request')
      expect(Object.keys(session.tools)).not.toContain('approve_request')
      expect(Object.keys(session.tools)).not.toContain('reject_request')
    } finally {
      await session.close()
    }
  })
})
