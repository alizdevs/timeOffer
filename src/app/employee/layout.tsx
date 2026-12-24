import { LayoutDashboard, FilePlus, ListChecks } from "lucide-react"
import { DashboardShell } from "@/components/common/dashboard-shell"
import type { DashboardNavItem } from "@/components/common/dashboard-nav"

const iconClassName = "h-4 w-4 shrink-0"

const navItems: DashboardNavItem[] = [
  { href: "/employee", label: "Dashboard", icon: <LayoutDashboard className={iconClassName} /> },
  {
    href: "/employee/new-request",
    label: "New Request",
    icon: <FilePlus className={iconClassName} />,
  },
  {
    href: "/employee/my-requests",
    label: "My Requests",
    icon: <ListChecks className={iconClassName} />,
  },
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
