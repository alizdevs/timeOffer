import Link from "next/link"
import { UserButton } from "@clerk/nextjs"
import { Clock } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  DashboardMobileNav,
  DashboardSidebarNav,
  type DashboardNavItem,
} from "@/components/common/dashboard-nav"

export function DashboardShell({
  items,
  homeHref,
  title,
  children,
}: {
  items: DashboardNavItem[]
  homeHref: string
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[16rem_1fr]">
      <aside className="hidden md:flex md:flex-col md:border-r md:bg-sidebar md:text-sidebar-foreground">
        <div className="flex h-16 items-center gap-2 border-b border-sidebar-border px-6">
          <Link href={homeHref} className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
              <Clock className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold">TimeOffer</span>
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <DashboardSidebarNav items={items} />
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-background/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <Link href={homeHref} className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
                <Clock className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold">TimeOffer</span>
            </Link>
          </div>
          <h1 className="hidden text-lg font-semibold md:block">{title}</h1>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <UserButton afterSignOutUrl="/" />
            <DashboardMobileNav items={items} />
          </div>
        </header>
        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
