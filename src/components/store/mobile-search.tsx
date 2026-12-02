"use client";

import { Search, X } from "lucide-react";
import { useState } from "react";

import { SiteSearch } from "./site-search";

/**
 * The search icon on smaller screens, where the header has no room for the search box. A tap opens the
 * box in a strip just under the header; searching or tapping the icon again closes it.
 */
export function MobileSearch({ buttonClass }: { buttonClass: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={open ? "Close search" : "Search"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`${buttonClass} xl:hidden`}
      >
        {open ? <X aria-hidden="true" className="size-5" strokeWidth={1.75} /> : <Search aria-hidden="true" className="size-5" strokeWidth={1.75} />}
      </button>
      {open && (
        <div
          onSubmit={() => setOpen(false)}
          className="absolute inset-x-0 top-full border-b border-[#ece7df] bg-white px-4 py-3 shadow-[0_10px_20px_rgb(0_0_0/0.06)] sm:px-6 lg:px-8 xl:hidden"
        >
          <SiteSearch autoFocus className="mx-auto max-w-2xl" />
        </div>
      )}
    </>
  );
}
