import { Search } from "lucide-react";
import Form from "next/form";

import { cn } from "@/lib/utils";

/** The product search box: a light field with a magnifier, as on the white header and in the phone menu. */
export function SiteSearch({ className, autoFocus = false }: { className?: string; autoFocus?: boolean }) {
  return (
    <Form action="/products" role="search" className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#888]"
      />
      <input
        type="search"
        name="q"
        required
        maxLength={100}
        autoFocus={autoFocus}
        aria-label="Search products"
        placeholder="Search carpets, rugs and more"
        className="h-10 w-full rounded-lg border border-[#e8e3db] bg-[#f6f4f1] pr-4 pl-10 text-sm text-[#111] transition-colors outline-none placeholder:text-[#999] focus:border-[#111] focus:bg-white"
      />
    </Form>
  );
}
