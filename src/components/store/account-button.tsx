"use client";

import { User } from "lucide-react";
import Link from "next/link";

import { useAuth } from "./auth-provider";

/** One icon in the header's right-hand group; on a wide screen its name shows under it. */
export const headerIconClass =
  "relative flex size-10 shrink-0 flex-col items-center justify-center rounded-lg text-[#111] transition-colors hover:bg-[#f5f3ef] sm:size-11 xl:h-12 xl:w-auto xl:min-w-[3.75rem] xl:gap-0.5 xl:px-2";
export const headerIconLabelClass = "hidden text-[0.68rem] leading-none font-medium text-[#444] xl:block";

export function AccountButton() {
  const { customer, openLogin } = useAuth();

  const content = (label: string) => (
    <>
      <User aria-hidden="true" className="size-5" strokeWidth={1.75} />
      <span className={headerIconLabelClass}>{label}</span>
    </>
  );

  if (customer) {
    return (
      <Link href="/account" aria-label="Your account" className={headerIconClass}>
        {content("Account")}
      </Link>
    );
  }

  return (
    <button type="button" aria-label="Log in" onClick={openLogin} className={headerIconClass}>
      {content("Log in")}
    </button>
  );
}
