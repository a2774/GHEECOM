"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

/**
 * The filter column of the shop. On a big screen it is a plain sidebar. On a phone the products come
 * first and a "Filters" button opens the same filters full screen, like a shop app, with a button at
 * the bottom that shows how many products match. The filters are the same boxes in the same form either
 * way, so every change still applies by itself.
 */
export function FilterPanel({
  children,
  clear,
  activeCount,
  resultCount,
}: {
  children: ReactNode;
  /** The "Clear all" link. */
  clear: ReactNode;
  /** How many filters are on, shown on the phone's Filters button. */
  activeCount: number;
  /** How many products match now, for the "Show N results" button. */
  resultCount: number;
}) {
  const [open, setOpen] = useState(false);

  // While the full-screen filters are open the page behind does not scroll, and Escape closes them.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="lg:self-start">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#ddd] bg-white text-sm font-semibold text-[#111] lg:hidden"
      >
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        Filters
        {activeCount > 0 && (
          <span className="flex min-w-5 items-center justify-center rounded-full bg-[#111] px-1.5 text-xs text-white">
            {activeCount}
          </span>
        )}
      </button>

      <div
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label={open ? "Filters" : undefined}
        className={open ? "fixed inset-0 z-[70] flex flex-col bg-white lg:static lg:z-auto lg:block" : "hidden lg:block"}
      >
        <div className="flex items-center justify-between border-b border-[#eee] px-4 py-3.5 lg:px-0 lg:pt-0 lg:pb-3">
          <p className="text-base font-semibold text-[#111] lg:text-sm lg:tracking-wide lg:uppercase">Filters</p>
          <div className="flex items-center gap-4">
            {clear}
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setOpen(false)}
              className="flex size-9 items-center justify-center rounded-full text-[#111] hover:bg-[#f5f5f5] lg:hidden"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-4 lg:overflow-visible lg:px-0">{children}</div>
        <div className="border-t border-[#eee] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-12 w-full rounded-lg bg-[#111] text-sm font-semibold tracking-wide text-white uppercase"
          >
            Show {resultCount} {resultCount === 1 ? "result" : "results"}
          </button>
        </div>
      </div>
    </div>
  );
}
