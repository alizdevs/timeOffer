import { z } from 'zod'
import type { AdminContext } from '../auth'
import { ToolError, toToolFailure, toolFailureSchema } from '../errors'
import { $Enums, type Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { type AnyToolDefinition, defineTool } from './types'

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50
// Employee-written free text is untrusted model input, so it is length-capped.
const MAX_TEXT_LENGTH = 500

const requestStatusEnum = z.enum(['PENDING', 'APPROVED', 'REJECTED'])

// Only the fields the AI needs. Dates are ISO strings because tool output is JSON.
const requestSchema = z.object({
  id: z.string(),
  type: z.nativeEnum($Enums.TimeOffType),
  status: z.nativeEnum($Enums.RequestStatus),
  startDate: z.string(),
  endDate: z.string(),
  workingDaysCount: z.number(),
  reason: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  employee: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string().nullable(),
    department: z.string().nullable(),
  }),
})

const requestInclude = {
  employee: {
    select: { id: true, firstName: true, lastName: true, department: true },
  },
} satisfies Prisma.TimeOffRequestInclude

type RequestWithEmployee = Prisma.TimeOffRequestGetPayload<{ include: typeof requestInclude }>

function truncate(value: string | null): string | null {
  return value && value.length > MAX_TEXT_LENGTH ? `${value.slice(0, MAX_TEXT_LENGTH)}…` : value
}

export function toRequestResult(request: RequestWithEmployee): z.infer<typeof requestSchema> {
  return {
    id: request.id,
    type: request.type,
    status: request.status,
    startDate: request.startDate.toISOString(),
    endDate: request.endDate.toISOString(),
    workingDaysCount: request.workingDaysCount,
    reason: truncate(request.reason),
    notes: truncate(request.notes),
    createdAt: request.createdAt.toISOString(),
    employee: request.employee,
  }
}

function parseDate(value: string, field: string): Date {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new ToolError(`Invalid ${field} date. Use YYYY-MM-DD.`, 'INVALID_DATE')
  }
  return date
}

async function findRecentRequest(context: AdminContext) {
  const request = await prisma.timeOffRequest.findFirst({
    where: { employee: { companyId: context.companyId } },
    include: requestInclude,
    orderBy: { createdAt: 'desc' }, // get the most recently created request first
  })

  if (!request) {
    throw new ToolError('Request not found', 'REQUEST_NOT_FOUND')
  }
  return request
}

export const getRecentRequest = defineTool({
  name: 'get_recent_request',
  description:
    "Get the single most recently created time-off request in the admin's company, regardless of status.",
  inputShape: { },
  outputSchema: z.union([z.object({ request: requestSchema }), toolFailureSchema]),
  handler: async (context: AdminContext) => {
    try {
      return { request: toRequestResult(await findRecentRequest(context)) }
    } catch (error) {
      return toToolFailure(error)
    }
  },
})

export const searchRequest = defineTool({
  name: 'search_request',
  description:
    "Search and filter the admin's company time-off requests by status, a free-text query (employee name, reason or notes), and/or a date range. Results are newest first and limited. Always scoped to the authenticated admin's company. Use this before answering any question about which requests exist.",
  inputShape: {
    status: requestStatusEnum.optional().describe('Filter requests by their status'),
    query: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe("Free-text match against the employee's first/last name, reason or notes"),
    from: z
      .string()
      .optional()
      .describe('Only requests that end on or after this date (YYYY-MM-DD)'),
    to: z
      .string()
      .optional()
      .describe('Only requests that start on or before this date (YYYY-MM-DD)'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(MAX_LIMIT)
      .optional()
      .describe(`Maximum number of requests to return (default ${DEFAULT_LIMIT}, max ${MAX_LIMIT})`),
  },
  outputSchema: z.union([z.object({ requests: z.array(requestSchema) }), toolFailureSchema]),
  handler: async (context: AdminContext, { status, query, from, to, limit }) => {
    try {
      const where: Prisma.TimeOffRequestWhereInput = {
        employee: { companyId: context.companyId },
        ...(status ? { status } : {}),
        ...(from ? { endDate: { gte: parseDate(from, 'from') } } : {}),
        ...(to ? { startDate: { lte: parseDate(to, 'to') } } : {}),
        ...(query
          ? {
              OR: [
                { reason: { contains: query, mode: 'insensitive' } },
                { notes: { contains: query, mode: 'insensitive' } },
                { employee: { firstName: { contains: query, mode: 'insensitive' } } },
                { employee: { lastName: { contains: query, mode: 'insensitive' } } },
              ],
            }
          : {}),
      }

      const requests = await prisma.timeOffRequest.findMany({
        where,
        include: requestInclude,
        orderBy: { createdAt: 'desc' },
        take: limit ?? DEFAULT_LIMIT,
      })
      return { requests: requests.map(toRequestResult) }
    } catch (error) {
      return toToolFailure(error)
    }
  },
})



export const findConflicts = defineTool({
  name: 'find_conflicts',
  description:
    "List approved and pending time-off requests in the admin's company that overlap a date range, to see who else is off. Optionally limit to one department.",
  inputShape: {
    from: z.string().describe('Start of the range (YYYY-MM-DD)'),
    to: z.string().describe('End of the range (YYYY-MM-DD)'),
    department: z.string().trim().min(1).optional().describe('Only include this department'),
  },
  outputSchema: z.union([z.object({ requests: z.array(requestSchema) }), toolFailureSchema]),
  handler: async (context: AdminContext, { from, to, department }) => {
    try {
      const requests = await prisma.timeOffRequest.findMany({
        where: {
          employee: {
            companyId: context.companyId,
            ...(department ? { department: { equals: department, mode: 'insensitive' } } : {}),
          },
          status: { in: ['APPROVED', 'PENDING'] },
          startDate: { lte: parseDate(to, 'to') },
          endDate: { gte: parseDate(from, 'from') },
        },
        include: requestInclude,
        orderBy: { startDate: 'asc' },
        take: MAX_LIMIT,
      })
      return { requests: requests.map(toRequestResult) }
    } catch (error) {
      return toToolFailure(error)
    }
  },
})

type ReviewDecision = 'APPROVED' | 'REJECTED'

// Runs in one transaction and only moves PENDING requests, so a request can never
// be reviewed twice or have its allowance deducted twice.
export async function reviewRequest(
  context: AdminContext,
  requestId: string,
  decision: ReviewDecision,
  notes?: string
) {
  const reviewed = await prisma.$transaction(async (tx) => {
    const request = await tx.timeOffRequest.findFirst({
      where: { id: requestId, employee: { companyId: context.companyId } },
    })

    if (!request) {
      throw new ToolError('Request not found', 'REQUEST_NOT_FOUND')
    }
    if (request.employeeId === context.userId) {
      throw new ToolError('Admins cannot review their own requests', 'CANNOT_REVIEW_OWN_REQUEST')
    }
    if (request.status !== 'PENDING') {
      throw new ToolError(`Request is already ${request.status}`, 'REQUEST_ALREADY_REVIEWED')
    }

    if (decision === 'APPROVED') {
      const employee = await tx.user.findUnique({
        where: { id: request.employeeId },
        select: { availableDays: true },
      })
      if (!employee || employee.availableDays < request.workingDaysCount) {
        throw new ToolError(
          'Employee does not have enough available days',
          'INSUFFICIENT_ALLOWANCE'
        )
      }
    }

    const updated = await tx.timeOffRequest.updateMany({
      where: { id: requestId, status: 'PENDING' },
      data: { status: decision, managerId: context.userId, ...(notes ? { notes } : {}) },
    })
    if (updated.count !== 1) {
      throw new ToolError('Request is already reviewed', 'REQUEST_ALREADY_REVIEWED')
    }

    if (decision === 'APPROVED') {
      await tx.user.update({
        where: { id: request.employeeId },
        data: { availableDays: { decrement: request.workingDaysCount } },
      })
    }

    return tx.timeOffRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: requestInclude,
    })
  })

  revalidatePath('/admin/time-off-requests')
  return toRequestResult(reviewed)
}

const reviewInputShape = {
  requestId: z.string().min(1).describe('The id of the PENDING request to review'),
  notes: z.string().trim().max(MAX_TEXT_LENGTH).optional().describe('Optional note for the employee'),
}

const reviewOutputSchema = z.union([z.object({ request: requestSchema }), toolFailureSchema])

export const approveRequest = defineTool({
  name: 'approve_request',
  description:
    "Approve one PENDING time-off request and deduct its working days from the employee's allowance. The admin is asked to confirm before it runs. Only call this when the admin explicitly asks to approve a specific request.",
  inputShape: reviewInputShape,
  outputSchema: reviewOutputSchema,
  requiresApproval: true,
  handler: async (context: AdminContext, { requestId, notes }) => {
    try {
      return { request: await reviewRequest(context, requestId, 'APPROVED', notes) }
    } catch (error) {
      return toToolFailure(error)
    }
  },
})

export const rejectRequest = defineTool({
  name: 'reject_request',
  description:
    'Reject one PENDING time-off request. The admin is asked to confirm before it runs. Only call this when the admin explicitly asks to reject a specific request.',
  inputShape: reviewInputShape,
  outputSchema: reviewOutputSchema,
  requiresApproval: true,
  handler: async (context: AdminContext, { requestId, notes }) => {
    try {
      return { request: await reviewRequest(context, requestId, 'REJECTED', notes) }
    } catch (error) {
      return toToolFailure(error)
    }
  },
})

export const requestTools: AnyToolDefinition[] = [
  getRecentRequest,
  searchRequest,
  findConflicts,
  approveRequest,
  rejectRequest,
]