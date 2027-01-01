"use client";

import { useRouter } from "next/navigation";

import { cn } from "@/lib/cn";

/** Ledger: tinted head, 44px rows, hairlines. Below md, each screen shows a list instead. */
export function Table({ children, className, label }: { children: React.ReactNode; className?: string; label: string }) {
  return (
    <div className="scroll-thin overflow-x-auto">
      <table aria-label={label} className={cn("w-full border-collapse text-left", className)}>
        {children}
      </table>
    </div>
  );
}

/** As in a savings book, money in and money out each have their own coloured column. */
type Movement = "deposit" | "withdrawal";
const HEAD: Record<Movement, string> = { deposit: "bg-royal-wash text-royal-deep", withdrawal: "bg-brass-wash text-brass-deep" };
const CELL: Record<Movement, string> = { deposit: "bg-royal-wash/50", withdrawal: "bg-brass-wash/50" };

export function Th({ children, right, movement, className, ...props }: { right?: boolean; movement?: Movement } & React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cn("h-9 border-b border-line-strong bg-rail px-3 text-[13px] font-medium whitespace-nowrap text-ink-soft", right && "text-right", movement && HEAD[movement], className)}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({ children, right, movement, className, ...props }: { right?: boolean; movement?: Movement } & React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn("h-11 border-b border-line px-3 py-1.5", right && "tabular text-right", movement && CELL[movement], className)} {...props}>
      {children}
    </td>
  );
}

/** Clickable row. The same address must also be a real link in one of its cells (keyboard, new tab). */
export function LinkRow({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <tr
      className={cn("cursor-pointer transition-colors hover:bg-rail", className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a,button") || window.getSelection()?.toString()) return;
        if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
        else router.push(href);
      }}
    >
      {children}
    </tr>
  );
}

/** Names and emails may break anywhere rather than push the amounts out of the frame. */
export const breakable = "[overflow-wrap:anywhere]";
export const cellLink = "[overflow-wrap:anywhere] font-medium text-ink underline-offset-4 hover:underline";
