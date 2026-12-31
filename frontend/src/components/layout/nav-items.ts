import { FileText, House, ReceiptText, ShieldUser, UserRound, Users, Zap } from "lucide-react";

import type { UserRole } from "@/types/api";

export interface NavItem {
  href: string;
  label: string;
  icon: typeof House;
  roles?: UserRole[];
  exact?: boolean;
}

/** Order set by the product brief. Consecutive arrays are separated by a gap. */
export const NAV_GROUPS: NavItem[][] = [
  [{ href: "/dashboard", label: "Vue d'ensemble", icon: House, exact: true }],
  [
    { href: "/dashboard/clients", label: "Clients", icon: Users },
    { href: "/dashboard/transactions", label: "Transactions", icon: ReceiptText },
    { href: "/dashboard/agents", label: "Agents", icon: ShieldUser, roles: ["ADMIN"] },
  ],
  [
    { href: "/dashboard/express", label: "Express", icon: Zap },
    { href: "/dashboard/documents", label: "Documents", icon: FileText },
  ],
  [{ href: "/dashboard/profile", label: "Profil", icon: UserRound }],
];

export function navFor(role: UserRole): NavItem[][] {
  return NAV_GROUPS.map((group) => group.filter((i) => !i.roles || i.roles.includes(role)));
}

export function isActive(pathname: string, item: Pick<NavItem, "href" | "exact">) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
