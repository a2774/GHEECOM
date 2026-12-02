"use client";

import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useActionState, useId, useState } from "react";

import { login } from "@/server/actions/admin-auth";

const labelClass = "mb-1.5 block text-sm font-medium text-gray-900";
const inputClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-white px-3.5 text-[15px] text-gray-900 outline-none transition placeholder:text-gray-400 hover:border-gray-400 focus:border-[#2f6f57] focus:ring-4 focus:ring-[#2f6f57]/10 disabled:opacity-60";

/** The admin's email and password, with a show-password switch and the reason when signing in fails. */
export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();

  return (
    <form action={action} className="mt-8 space-y-5" aria-describedby={error ? errorId : undefined}>
      <div>
        <label htmlFor={emailId} className={labelClass}>
          Email
        </label>
        <input
          id={emailId}
          type="email"
          name="email"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          disabled={pending}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor={passwordId} className={labelClass}>
          Password
        </label>
        <div className="relative">
          <input
            id={passwordId}
            type={showPassword ? "text" : "password"}
            name="password"
            required
            autoComplete="current-password"
            placeholder="Your password"
            disabled={pending}
            className={`${inputClass} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:outline-none"
          >
            {showPassword ? <EyeOff aria-hidden="true" className="size-[18px]" /> : <Eye aria-hidden="true" className="size-[18px]" />}
          </button>
        </div>
      </div>

      {error && (
        <div
          id={errorId}
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 animate-in fade-in slide-in-from-top-1"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2f6f57] text-[15px] font-semibold text-white transition-colors hover:bg-[#265a47] focus-visible:ring-4 focus-visible:ring-[#2f6f57]/25 focus-visible:outline-none active:bg-[#1f4d3c] disabled:cursor-wait disabled:opacity-80"
      >
        {pending && <Loader2 aria-hidden="true" className="size-[18px] animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
