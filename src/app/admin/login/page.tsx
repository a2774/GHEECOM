import { ArrowLeft, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { LoginForm } from "@/components/admin/login-form";

export const instant = false;

/** The admin sign-in: the shop's name at the top and one plain form in the middle, in the admin's grays. */
export default function AdminLoginPage() {
  return (
    <main className="flex min-h-svh flex-col bg-white px-5 py-6 sm:px-10 sm:py-8">
      <Link href="/" className="flex items-center gap-2.5 self-start">
        <Image src="/brand-symbol.svg" alt="" width={36} height={36} className="size-9" priority />
        <span>
          <span className="block text-[15px] font-semibold tracking-tight text-gray-950">Ganga Handmade</span>
          <span className="block text-xs text-gray-500">Shop manager</span>
        </span>
      </Link>

      <div className="flex flex-1 items-center justify-center py-12">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-medium tracking-tight text-gray-950">Welcome back</h1>
          <p className="mt-2 text-[15px] text-gray-500">Sign in to manage your orders, products and stock.</p>

          <LoginForm />

          <p className="mt-8 flex items-start gap-2 text-xs leading-relaxed text-gray-500">
            <ShieldCheck aria-hidden="true" className="mt-px size-4 shrink-0 text-gray-400" />
            Only the owner and the team members added under Team can sign in.
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 transition-colors hover:text-gray-950"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to the store
          </Link>
        </div>
      </div>
    </main>
  );
}
