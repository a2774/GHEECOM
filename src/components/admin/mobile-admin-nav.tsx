"use client";

import { Boxes, Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AdminNav } from "./admin-nav";
import type { AdminIdentity } from "@/server/auth/admin-session";
import { useAdminMode } from "@/components/admin/admin-mode-context";

/** The admin's top row on phones and tablets, with the sidebar opening as a drawer, all in light gray. */
export function MobileAdminNav({ admin, ordersToProcess }: { admin: AdminIdentity; ordersToProcess: number }) {
  const [open, setOpen] = useState(false);
  const { toggleMode, isPro } = useAdminMode();

  return (
    <>
      <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-4 py-3 text-gray-900 lg:hidden">
        <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#2f6f57] text-white">
            <Boxes className="size-4" />
          </span>
          <span className="truncate text-sm font-semibold tracking-tight text-gray-950">Ganga Handmade</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMode}
            title={`Switch to ${isPro ? "Normal" : "Pro"} menu`}
            className="cursor-pointer rounded-lg bg-gray-200/70 px-2.5 py-1.5 text-xs font-semibold text-gray-800"
          >
            {isPro ? "Pro" : "Normal"}
          </button>

          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className="cursor-pointer rounded-lg p-2 text-gray-800 transition-colors hover:bg-gray-200/70"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-gray-900/30 backdrop-blur-xs transition-opacity" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-4/5 max-w-xs flex-col overflow-hidden border-r border-gray-200 bg-gray-50 shadow-2xl">
            <AdminNav admin={admin} ordersToProcess={ordersToProcess} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
