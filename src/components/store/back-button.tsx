"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A "Back" button for the top of a store page. It goes back to the page the customer came from (for
 * example the product list with its filters still set). When the page was opened directly, with nothing
 * to go back to, it opens `fallbackHref` instead.
 */
export function BackButton({
  fallbackHref = "/",
  children = "Back",
  className = "mb-5",
}: {
  fallbackHref?: string;
  children?: ReactNode;
  className?: string;
}) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallbackHref))}
      // cn() lets a page shrink the button (for example "h-9 px-3 text-sm") instead of both sizes clashing.
      className={cn(
        "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-background px-4 text-base font-medium text-foreground/80 transition-colors hover:border-foreground/30 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {children}
    </button>
  );
}
