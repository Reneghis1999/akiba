import { FileText, LayoutGrid, ReceiptText, ShieldUser, UserRound, Users, Wallet, Zap } from "lucide-react";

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
  { href: "/dashboard", label: "Vue d'ensemble", icon: LayoutGrid, exact: true },
  { href: "/dashboard/clients", label: "Clients", icon: Users },
  { href: "/dashboard/wallets", label: "Wallets", icon: Wallet },
  { href: "/dashboard/transactions", label: "Transactions", icon: ReceiptText },
  { href: "/dashboard/express", label: "Express", icon: Zap, accent: true },
  { href: "/dashboard/receipts", label: "Documents", icon: FileText },
  { href: "/dashboard/agents", label: "Agents", icon: ShieldUser, roles: ["ADMIN"] },
  { href: "/dashboard/profile", label: "Profil", icon: UserRound },
];

/** Label of the section that owns a path (used by the desktop header). */
export function sectionFor(pathname: string): NavItem | undefined {
  return [...NAV_ITEMS].sort((a, b) => b.href.length - a.href.length).find((i) => isActive(pathname, i));
}

export function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
