import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Wallet,
  Ticket,
  Settings,
} from "lucide-react"
import { DashboardShell } from "@/components/common/dashboard-shell"
import type { DashboardNavItem } from "@/components/common/dashboard-nav"

const iconClassName = "h-4 w-4 shrink-0"

const navItems: DashboardNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: <LayoutDashboard className={iconClassName} /> },
  {
    href: "/admin/time-off-requests",
    label: "Time Off Requests",
    icon: <ClipboardList className={iconClassName} />,
  },
  { href: "/admin/employees", label: "Employees", icon: <Users className={iconClassName} /> },
  {
    href: "/admin/employees/allowance",
    label: "Allowances",
    icon: <Wallet className={iconClassName} />,
  },
  {
    href: "/admin/invitation-codes",
    label: "Invitation Codes",
    icon: <Ticket className={iconClassName} />,
  },
  {
    href: "/admin/company-settings",
    label: "Company Settings",
    icon: <Settings className={iconClassName} />,
  },
]

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <DashboardShell items={navItems} homeHref="/admin" title="Admin">
      {children}
    </DashboardShell>
  )
}
