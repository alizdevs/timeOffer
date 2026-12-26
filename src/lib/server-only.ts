import 'server-only'
import { cache } from 'react'
import {prisma} from './prisma'
import { currentUser } from '@clerk/nextjs/server'

export const getAdminUser = cache(async () => {

    const authUser = await currentUser()
    if(!authUser) {
        throw new Error('Not authenticated')
    }

    const adminUser = await prisma.user.findUnique({
        where:{
            clerkId: authUser.id,
            role:'ADMIN',
            companyId: authUser.publicMetadata.companyId!
        }
    })

    if(!adminUser) {
        throw new Error('Not authorized')
    }

    return adminUser
})