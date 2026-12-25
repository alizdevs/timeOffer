import 'server-only'
import { cache } from 'react'
import { getAdminUser } from '../server-only';


export interface AdminContext {
    userId: string;
    clerkId: string;
    companyId: string;
    email: string;
    name: string;

}

export const getAdminMcpContext = cache(async (): Promise<AdminContext> => {
    const adminUser = await getAdminUser()

    return {
        userId: adminUser.id,
        clerkId: adminUser.clerkId,
        companyId: adminUser.companyId,
        email: adminUser.email,
        name: adminUser.firstName ?? 'Admin'
    }
})