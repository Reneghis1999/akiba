"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

import { cn } from "@/lib/cn";
import { IconButton } from "./button";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Focus trap, Escape and scroll lock. Runs only when `open` changes, so re-renders never move the focus. */
function useOverlayBehaviour(open: boolean, onClose: () => void, panel: React.RefObject<HTMLDivElement | null>) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const raf = requestAnimationFrame(() => {
      const node = panel.current;
      const target = node?.querySelector<HTMLElement>("[data-autofocus]") ?? node?.querySelector<HTMLElement>(FOCUSABLE);
      (target ?? node)?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === "Tab" && panel.current) {
        const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (!items.length) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, panel]);
}

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  /** Prevent closing on backdrop click (e.g. while a financial operation is pending). */
  dismissible?: boolean;
}

export function Dialog({ open, onClose, title, description, children, footer, className, dismissible = true }: OverlayProps) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = dismissible ? onClose : () => {};
  useOverlayBehaviour(open, close, panel);
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-ink/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={cn(
              "relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-overlay bg-paper shadow-overlay outline-none sm:max-w-lg sm:rounded-overlay",
              className,
            )}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="flex items-start gap-4 border-b border-line px-5 py-4">
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="text-[18px] leading-snug font-semibold text-ink">
                  {title}
                </h2>
                {description && <div className="mt-0.5 text-[14px] text-ink-soft">{description}</div>}
              </div>
              {dismissible && (
                <IconButton label="Fermer" onClick={onClose} className="-mt-1 -mr-2">
                  <X className="size-5" aria-hidden />
                </IconButton>
              )}
            </div>
            {children ? <div className="scroll-thin overflow-y-auto px-5 py-5">{children}</div> : null}
            {footer && <div className="flex flex-col-reverse gap-2 border-t border-line bg-canvas px-5 py-3.5 sm:flex-row sm:justify-end">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Side sheet wearing the cover: it holds the navigation on phones and tablets. */
export function Drawer({ open, onClose, title, children, footer }: Pick<OverlayProps, "open" | "onClose" | "title" | "children" | "footer">) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useOverlayBehaviour(open, onClose, panel);
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div className="absolute inset-0 bg-ink/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="on-royal absolute inset-y-0 left-0 flex w-[min(86%,320px)] flex-col bg-royal text-paper outline-none"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-6">
              <h2 id={titleId} className="text-[16px] font-semibold">
                {title}
              </h2>
              <IconButton label="Fermer" onClick={onClose} className="text-sky hover:bg-royal-deep hover:text-paper">
                <X className="size-5" aria-hidden />
              </IconButton>
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto">{children}</div>
            {footer}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
