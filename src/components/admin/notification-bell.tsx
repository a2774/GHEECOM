"use client";

import { Bell, MessageSquare, ShoppingBag, Star, Undo2, UserPlus, XCircle } from "lucide-react";
import Link from "next/link";
import { type ComponentType, useState } from "react";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { timeAgo } from "@/lib/time-ago";
import type { Notice, NoticeKind, TodoItem } from "@/server/services/admin-notifications";

import { countNew, useSeenNotices } from "./use-admin-feed";

const kinds: Record<NoticeKind, { icon: ComponentType<{ className?: string }>; tone: string }> = {
  order: { icon: ShoppingBag, tone: "bg-[#e7f3ee] text-[#2f6f57]" },
  cancelled: { icon: XCircle, tone: "bg-red-50 text-red-700" },
  return: { icon: Undo2, tone: "bg-amber-50 text-amber-700" },
  enquiry: { icon: MessageSquare, tone: "bg-[#e7f3ee] text-[#2f6f57]" },
  review: { icon: Star, tone: "bg-amber-50 text-amber-600" },
  customer: { icon: UserPlus, tone: "bg-[#e7f3ee] text-[#2f6f57]" },
};

/** One notification: its icon, what happened, the detail and how long ago, with a dot while it is new. */
export function NoticeRow({ notice, now, isNew }: { notice: Notice; now: number; isNew: boolean }) {
  const { icon: Icon, tone } = kinds[notice.kind];
  return (
    <>
      <span aria-hidden="true" className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-gray-900">{notice.title}</span>
        <span className="mt-0.5 line-clamp-2 text-[0.8rem] leading-snug font-normal text-gray-600">{notice.text}</span>
        <span className="mt-1 block text-xs font-normal text-gray-500" suppressHydrationWarning>
          {timeAgo(notice.at, now)}
        </span>
      </span>
      {isNew && (
        <span className="mt-2 size-2 shrink-0 rounded-full bg-[#2f6f57]">
          <span className="sr-only">New</span>
        </span>
      )}
    </>
  );
}

const itemClass =
  "items-start gap-3 rounded-lg px-2.5 py-2.5 text-sm text-gray-900 hover:bg-gray-50 focus:bg-gray-50 [&_svg]:size-4 [&_svg]:text-current";

/**
 * The bell with the number of new notifications. It opens a list of what happened in the shop (new
 * orders, returns, enquiries, reviews, sign-ups) and the work waiting now. Opening it marks them seen.
 */
export function NotificationBell({
  notices,
  todo,
  triggerClassName,
  labelClassName,
  showShopManager = false,
}: {
  notices: Notice[];
  todo: TodoItem[];
  triggerClassName: string;
  /** The word under the bell (the store's header shows one under each icon on wide screens). */
  labelClassName?: string;
  /** Adds an "Open Shop Manager" button at the bottom (in the store). */
  showShopManager?: boolean;
}) {
  const { seenAt, markSeen } = useSeenNotices();
  // While the list is open, the notices that were new when it opened keep their dot.
  const [openedAfter, setOpenedAfter] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const fresh = countNew(notices, seenAt);

  return (
    <DropdownMenu
      modal={false}
      onOpenChange={(open) => {
        if (open) {
          setOpenedAfter(seenAt);
          setNow(Date.now());
          markSeen();
        } else {
          setOpenedAfter(null);
        }
      }}
    >
      <DropdownMenuTrigger aria-label={fresh > 0 ? `Notifications, ${fresh} new` : "Notifications"} className={triggerClassName}>
        <span className="relative">
          <Bell aria-hidden="true" className="size-5" strokeWidth={1.75} />
          {fresh > 0 && (
            <span className="absolute -top-2 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[0.65rem] leading-none font-semibold text-white ring-2 ring-white">
              {fresh > 9 ? "9+" : fresh}
            </span>
          )}
        </span>
        {labelClassName && <span className={labelClassName}>Alerts</span>}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={10}
        collisionPadding={12}
        className="w-[min(25rem,calc(100vw-1.5rem))] rounded-2xl border-gray-200 p-0 text-gray-900 shadow-[0_12px_40px_rgb(0_0_0/0.12)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3">
          <p className="text-base font-semibold text-gray-900">Notifications</p>
          <DropdownMenuItem
            asChild
            className="w-auto px-2 py-1 text-sm font-semibold text-[#2f6f57] hover:bg-[#e7f3ee] focus:bg-[#e7f3ee]"
          >
            <Link href="/admin/notifications" prefetch={false}>
              See all
            </Link>
          </DropdownMenuItem>
        </div>

        {todo.length > 0 && (
          <div className="border-b border-gray-100 px-4 py-3">
            <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase">To do</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {todo.map((item) => (
                <DropdownMenuItem
                  key={item.key}
                  asChild
                  className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-800 hover:border-[#2f6f57]/30 hover:bg-[#e7f3ee] focus:bg-[#e7f3ee]"
                >
                  <Link href={item.href} prefetch={false}>
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          </div>
        )}

        <div className="max-h-[min(26rem,60vh)] overflow-y-auto p-1.5">
          {notices.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-gray-500">Nothing new in the last 30 days.</p>
          ) : (
            notices.slice(0, 12).map((notice) => (
              <DropdownMenuItem key={notice.id} asChild className={itemClass}>
                <Link href={notice.href} prefetch={false}>
                  <NoticeRow
                    notice={notice}
                    now={now}
                    isNew={openedAfter !== null && Date.parse(notice.at) > openedAfter}
                  />
                </Link>
              </DropdownMenuItem>
            ))
          )}
        </div>

        {showShopManager && (
          <div className="border-t border-gray-100 p-2">
            <DropdownMenuItem
              asChild
              className="justify-center rounded-lg bg-[#2f6f57] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[#265a47] focus:bg-[#265a47] [&_svg]:text-white"
            >
              <Link href="/admin" prefetch={false}>
                Open Shop Manager
              </Link>
            </DropdownMenuItem>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
