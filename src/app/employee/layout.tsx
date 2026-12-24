import { LayoutDashboard, FilePlus, ListChecks } from "lucide-react"
import { DashboardShell } from "@/components/common/dashboard-shell"
import type { DashboardNavItem } from "@/components/common/dashboard-nav"

const navItems: DashboardNavItem[] = [
  { href: "/employee", label: "Dashboard", icon: LayoutDashboard },
  { href: "/employee/new-request", label: "New Request", icon: FilePlus },
  { href: "/employee/my-requests", label: "My Requests", icon: ListChecks },
]

export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <DashboardShell items={navItems} homeHref="/employee" title="Employee">
      {children}
    </DashboardShell>
  )
}
