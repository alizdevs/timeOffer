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

const navItems: DashboardNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/time-off-requests", label: "Time Off Requests", icon: ClipboardList },
  { href: "/admin/employees", label: "Employees", icon: Users },
  { href: "/admin/employees/allowance", label: "Allowances", icon: Wallet },
  { href: "/admin/invitation-codes", label: "Invitation Codes", icon: Ticket },
  { href: "/admin/company-settings", label: "Company Settings", icon: Settings },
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
