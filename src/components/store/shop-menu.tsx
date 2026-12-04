"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import type { NavColumn } from "@/lib/navigation";

// How long the menu waits after the pointer leaves, so a slanting move towards a far column, which
// briefly leaves the menu, does not close it.
const closeDelayMs = 300;

/**
 * The "Shop" menu in the header: craft, room, collection and service links in four columns.
 *
 * Pointing at "Shop" opens it and it stays open while the pointer is on the button or the panel (the
 * button fills the header's height, so there is no gap between them). A click on "Shop" keeps it open
 * until a click elsewhere, Escape or a link; a second click closes it.
 */
export function ShopMenu({ columns }: { columns: NavColumn[] }) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  const cancelClose = useCallback(() => window.clearTimeout(closeTimer.current), []);
  const close = useCallback(() => {
    cancelClose();
    setOpen(false);
    setPinned(false);
  }, [cancelClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    const onClick = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open, close]);

  useEffect(() => cancelClose, [cancelClose]);

  return (
    <div
      ref={root}
      className="flex h-16 items-center"
      onMouseEnter={() => {
        cancelClose();
        setOpen(true);
      }}
      onMouseLeave={() => {
        if (pinned) return;
        cancelClose();
        closeTimer.current = window.setTimeout(() => setOpen(false), closeDelayMs);
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          // Opened by pointing at it: the click keeps it open. Already kept open: the click closes it.
          if (open && pinned) {
            close();
          } else {
            setOpen(true);
            setPinned(true);
          }
        }}
        className={`flex cursor-pointer items-center gap-1 py-2 text-[0.92rem] font-medium transition-colors hover:text-[#111] ${
          open ? "text-[#111]" : "text-[#333]"
        }`}
      >
        Shop
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.75} />
      </button>
      <div id={panelId} hidden={!open} className="absolute inset-x-4 top-full pt-2 sm:inset-x-6 lg:inset-x-8">
        <div className="grid grid-cols-4 gap-8 rounded-xl border border-[#ece7df] bg-white p-8 text-[#111] shadow-[0_20px_40px_rgb(0_0_0/0.08)]">
          {columns.map(({ title, links }) => (
            <div key={title}>
              <p className="text-xs font-semibold tracking-[0.12em] text-[#8a7a5c] uppercase">{title}</p>
              <ul className="mt-3 space-y-0.5">
                {links.map(({ label, href }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={close}
                      className="-mx-2 block rounded-md px-2 py-1.5 text-sm text-[#444] transition-colors hover:bg-[#f5f3ef] hover:text-[#111]"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
