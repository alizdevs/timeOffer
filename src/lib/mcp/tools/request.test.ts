import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const tx = {
    timeOffRequest: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    user: { findUnique: vi.fn(), update: vi.fn() },
  }
  return {
    tx,
    prisma: {
      timeOffRequest: { findMany: vi.fn(), findFirst: vi.fn() },
      $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    },
  }
})

vi.mock('@/lib/prisma', () => ({ default: mocks.prisma }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { getTools } from './index'
import { approveRequest, rejectRequest, reviewRequest, searchRequest } from './request'

const context = {
  userId: 'admin-1',
  clerkId: 'clerk-1',
  companyId: 'company-1',
  email: 'admin@example.com',
  name: 'Admin',
}

const pendingRequest = {
  id: 'req-1',
  employeeId: 'emp-1',
  status: 'PENDING',
  workingDaysCount: 3,
}

const fullRequest = {
  id: 'req-1',
  type: 'VACATION',
  status: 'APPROVED',
  startDate: new Date('2026-01-05'),
  endDate: new Date('2026-01-07'),
  workingDaysCount: 3,
  reason: null,
  notes: null,
  createdAt: new Date('2026-01-01'),
  employee: { id: 'emp-1', firstName: 'Ada', lastName: null, department: null },
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('search_request', () => {
  it('always scopes to the admin company and caps the result size', async () => {
    mocks.prisma.timeOffRequest.findMany.mockResolvedValue([])

    await searchRequest.handler(context, { status: 'PENDING' })

    const args = mocks.prisma.timeOffRequest.findMany.mock.calls[0][0]
    expect(args.where.employee).toEqual({ companyId: 'company-1' })
    expect(args.where.status).toBe('PENDING')
    expect(args.take).toBe(10)
  })

  it('returns a failure for an invalid date without querying', async () => {
    const result = await searchRequest.handler(context, { from: 'not-a-date' })

    expect(result).toMatchObject({ success: false, code: 'INVALID_DATE' })
    expect(mocks.prisma.timeOffRequest.findMany).not.toHaveBeenCalled()
  })

  it('truncates long employee-written text', async () => {
    mocks.prisma.timeOffRequest.findMany.mockResolvedValue([
      { ...fullRequest, notes: 'x'.repeat(2000) },
    ])

    const result = await searchRequest.handler(context, {})

    expect('requests' in result && result.requests[0].notes?.length).toBeLessThan(600)
  })
})

describe('reviewRequest', () => {
  it('rejects requests from another company', async () => {
    mocks.tx.timeOffRequest.findFirst.mockResolvedValue(null)

    await expect(reviewRequest(context, 'req-1', 'APPROVED')).rejects.toMatchObject({
      code: 'REQUEST_NOT_FOUND',
    })
    expect(mocks.tx.timeOffRequest.findFirst.mock.calls[0][0].where).toEqual({
      id: 'req-1',
      employee: { companyId: 'company-1' },
    })
  })

  it("does not let an admin review their own request", async () => {
    mocks.tx.timeOffRequest.findFirst.mockResolvedValue({ ...pendingRequest, employeeId: 'admin-1' })

    await expect(reviewRequest(context, 'req-1', 'APPROVED')).rejects.toMatchObject({
      code: 'CANNOT_REVIEW_OWN_REQUEST',
    })
  })

  it('does not review a request twice', async () => {
    mocks.tx.timeOffRequest.findFirst.mockResolvedValue({ ...pendingRequest, status: 'APPROVED' })

    await expect(reviewRequest(context, 'req-1', 'APPROVED')).rejects.toMatchObject({
      code: 'REQUEST_ALREADY_REVIEWED',
    })
    expect(mocks.tx.user.update).not.toHaveBeenCalled()
  })

  it('refuses to approve beyond the available allowance', async () => {
    mocks.tx.timeOffRequest.findFirst.mockResolvedValue(pendingRequest)
    mocks.tx.user.findUnique.mockResolvedValue({ availableDays: 2 })

    await expect(reviewRequest(context, 'req-1', 'APPROVED')).rejects.toMatchObject({
      code: 'INSUFFICIENT_ALLOWANCE',
    })
    expect(mocks.tx.timeOffRequest.updateMany).not.toHaveBeenCalled()
  })

  it('approves a pending request and deducts the working days once', async () => {
    mocks.tx.timeOffRequest.findFirst.mockResolvedValue(pendingRequest)
    mocks.tx.user.findUnique.mockResolvedValue({ availableDays: 10 })
    mocks.tx.timeOffRequest.updateMany.mockResolvedValue({ count: 1 })
    mocks.tx.timeOffRequest.findUniqueOrThrow.mockResolvedValue(fullRequest)

    const result = await reviewRequest(context, 'req-1', 'APPROVED')

    expect(mocks.tx.timeOffRequest.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'req-1', status: 'PENDING' },
      data: { status: 'APPROVED', managerId: 'admin-1' },
    })
    expect(mocks.tx.user.update).toHaveBeenCalledWith({
      where: { id: 'emp-1' },
      data: { availableDays: { decrement: 3 } },
    })
    expect(result.status).toBe('APPROVED')
  })

  it('does not deduct days when rejecting', async () => {
    mocks.tx.timeOffRequest.findFirst.mockResolvedValue(pendingRequest)
    mocks.tx.timeOffRequest.updateMany.mockResolvedValue({ count: 1 })
    mocks.tx.timeOffRequest.findUniqueOrThrow.mockResolvedValue({ ...fullRequest, status: 'REJECTED' })

    await reviewRequest(context, 'req-1', 'REJECTED', 'Team is short-staffed')

    expect(mocks.tx.user.update).not.toHaveBeenCalled()
    expect(mocks.tx.timeOffRequest.updateMany.mock.calls[0][0].data.notes).toBe('Team is short-staffed')
  })

  it('does not deduct days if another review won the race', async () => {
    mocks.tx.timeOffRequest.findFirst.mockResolvedValue(pendingRequest)
    mocks.tx.user.findUnique.mockResolvedValue({ availableDays: 10 })
    mocks.tx.timeOffRequest.updateMany.mockResolvedValue({ count: 0 })

    await expect(reviewRequest(context, 'req-1', 'APPROVED')).rejects.toMatchObject({
      code: 'REQUEST_ALREADY_REVIEWED',
    })
    expect(mocks.tx.user.update).not.toHaveBeenCalled()
  })
})

describe('tool registry', () => {
  it('hides tools that change data unless mutations are enabled', () => {
    const readOnly = getTools(false).map((tool) => tool.name)
    const all = getTools(true).map((tool) => tool.name)

    expect(readOnly).not.toContain('approve_request')
    expect(readOnly).not.toContain('reject_request')
    expect(all).toContain('approve_request')
    expect(all).toContain('reject_request')
  })

  it('marks both review tools as requiring approval', () => {
    expect(approveRequest.requiresApproval).toBe(true)
    expect(rejectRequest.requiresApproval).toBe(true)
  })
})
