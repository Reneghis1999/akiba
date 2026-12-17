import { FileText, LayoutGrid, ReceiptText, ShieldUser, UserRound, Users, Wallet, Zap } from "lucide-react";

import type { UserRole } from "@/types/api";

export interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutGrid;
  group: NavGroup;
  roles?: UserRole[];
  exact?: boolean;
}

export type NavGroup = "Pilotage" | "Opérations" | "Registre" | "Administration" | "Compte";

export const NAV_GROUPS: NavGroup[] = ["Pilotage", "Opérations", "Registre", "Administration", "Compte"];

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Vue d'ensemble", icon: LayoutGrid, group: "Pilotage", exact: true },
  { href: "/dashboard/express", label: "Guichet express", icon: Zap, group: "Opérations" },
  { href: "/dashboard/transactions", label: "Transactions", icon: ReceiptText, group: "Opérations" },
  { href: "/dashboard/receipts", label: "Documents", icon: FileText, group: "Opérations" },
  { href: "/dashboard/clients", label: "Clients", icon: Users, group: "Registre" },
  { href: "/dashboard/wallets", label: "Wallets", icon: Wallet, group: "Registre" },
  { href: "/dashboard/agents", label: "Agents", icon: ShieldUser, group: "Administration", roles: ["ADMIN"] },
  { href: "/dashboard/profile", label: "Profil", icon: UserRound, group: "Compte" },
];

export function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** Item that owns a path (used by the header breadcrumb). */
export function sectionFor(pathname: string): NavItem | undefined {
  return [...NAV_ITEMS].sort((a, b) => b.href.length - a.href.length).find((i) => isActive(pathname, i));
}
