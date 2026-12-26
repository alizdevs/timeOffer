

import AdminAiChat from './components/admin-ai-chat'
import { getAdminUser } from '@/lib/server-only'

export const metadata = {
  title: 'Admin AI Assistant',
}

export default async function AdminAiPage() {
    const adminUser = await getAdminUser()
    return (
        <div className='h-svh'>
         
            <AdminAiChat adminName={adminUser.firstName ?? 'Admin'} />
        </div>
    )
}