import { z } from 'zod'
import type { AdminContext } from '../auth'
import { toToolFailure, toolFailureSchema } from '../errors'
import { $Enums } from '@prisma/client'
import prisma from '@/lib/prisma'
import { type AnyToolDefinition, defineTool } from './types'

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50

const employeeBalanceSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  department: z.string().nullable(),
  role: z.nativeEnum($Enums.UserRole),
  availableDays: z.number(),
  pendingDays: z.number(),
})

export const getEmployeeBalance = defineTool({
  name: 'get_employee_balance',
  description:
    "Get employees' remaining time-off allowance (availableDays) and the working days tied up in their PENDING requests. Search by first or last name, or list the first employees in the admin's company.",
  inputShape: {
    query: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe("Match against the employee's first or last name"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(MAX_LIMIT)
      .optional()
      .describe(`Maximum number of employees to return (default ${DEFAULT_LIMIT}, max ${MAX_LIMIT})`),
  },
  outputSchema: z.union([z.object({ employees: z.array(employeeBalanceSchema) }), toolFailureSchema]),
  handler: async (context: AdminContext, { query, limit }) => {
    try {
      const users = await prisma.user.findMany({
        where: {
          companyId: context.companyId,
          ...(query
            ? {
                OR: [
                  { firstName: { contains: query, mode: 'insensitive' } },
                  { lastName: { contains: query, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          department: true,
          role: true,
          availableDays: true,
          timeOffRequests: {
            where: { status: 'PENDING' },
            select: { workingDaysCount: true },
          },
        },
        orderBy: { firstName: 'asc' },
        take: limit ?? DEFAULT_LIMIT,
      })

      return {
        employees: users.map(({ timeOffRequests, ...user }) => ({
          ...user,
          pendingDays: timeOffRequests.reduce((sum, r) => sum + r.workingDaysCount, 0),
        })),
      }
    } catch (error) {
      return toToolFailure(error)
    }
  },
})

export const employeeTools: AnyToolDefinition[] = [getEmployeeBalance]
