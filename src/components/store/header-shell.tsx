"use client";

import { type ReactNode, useEffect, useState } from "react";

import { poppinsClass } from "@/lib/fonts/poppins";

/**
 * The white bar fixed under the offer strip. Once the page is scrolled it gets a soft shadow instead of
 * its thin bottom line, so it reads as floating above the content.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-9 z-40 border-b bg-white transition-shadow duration-200 ${poppinsClass} ${
        scrolled ? "border-transparent shadow-[0_6px_24px_rgb(0_0_0/0.08)]" : "border-[#ece7df]"
      }`}
    >
      {children}
    </header>
  );
}
