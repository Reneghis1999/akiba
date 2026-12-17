import { FileText, LayoutGrid, ReceiptText, ShieldUser, Users, Wallet, Zap } from "lucide-react";

import type { UserRole } from "@/types/api";

export interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutGrid;
  roles?: UserRole[];
  accent?: boolean;
  exact?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutGrid, exact: true },
  { href: "/dashboard/clients", label: "Clients", icon: Users },
  { href: "/dashboard/wallets", label: "Wallets", icon: Wallet },
  { href: "/dashboard/transactions", label: "Transactions", icon: ReceiptText },
  { href: "/dashboard/express", label: "Express", icon: Zap, accent: true },
  { href: "/dashboard/receipts", label: "Documents", icon: FileText },
  { href: "/dashboard/agents", label: "Agents", icon: ShieldUser, roles: ["ADMIN"] },
];

export function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
