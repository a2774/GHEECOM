"use client";

import { AlertCircle, Eye, EyeOff, Mail } from "lucide-react";
import Image from "next/image";
import { type FormEvent, type ReactNode, useEffect, useId, useState, useTransition } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { poppinsClass } from "@/lib/fonts/poppins";
import { supportEmail } from "@/lib/site";
import {
  type AuthResult,
  isGoogleEnabled,
  loginCustomer,
  loginWithGoogle,
  registerCustomer,
} from "@/server/actions/customer-auth";

type Mode = "login" | "register" | "forgot";

const boxClass =
  "flex h-11 items-center overflow-hidden rounded-lg border border-[#ddd] bg-white transition-colors focus-within:border-[#111] focus-within:ring-1 focus-within:ring-[#111]";
const inputClass = "h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-[#111] outline-none placeholder:text-[#aaa]";
const linkClass = "font-medium text-[#007185] hover:text-[#c7511f] hover:underline";

const copy = {
  login: { title: "Welcome back", note: "Log in to see your cart, orders and wishlist." },
  register: { title: "Create your account", note: "Save your cart and track your orders in one place." },
  forgot: { title: "Forgot your password?", note: "We will help you get back into your account." },
};

/** A label above its input, the way shop apps lay out forms. */
function Field({ label, aside, hint, children }: { label: string; aside?: ReactNode; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-[#333]">
          {label}
        </label>
        {aside}
      </div>
      {children(id)}
      {hint && <p className="mt-1 text-xs text-[#888]">{hint}</p>}
    </div>
  );
}

function PasswordInput({ id, name, autoComplete, placeholder }: { id: string; name: string; autoComplete: string; placeholder: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={boxClass}>
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required
        placeholder={placeholder}
        className={inputClass}
      />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="flex h-full w-11 shrink-0 items-center justify-center text-[#888] transition-colors hover:text-[#111]"
      >
        {visible ? <EyeOff aria-hidden="true" className="size-[18px]" /> : <Eye aria-hidden="true" className="size-[18px]" />}
      </button>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-[18px]">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}

/**
 * Log in and sign up in one small window: a switch at the top, a label above every box, a button to show
 * the password, and Google when it is set up. Kept simple, like the login of a shop app.
 */
export function LoginDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => Promise<void>;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) void isGoogleEnabled().then(setGoogleReady);
  }, [open]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result: AuthResult =
        mode === "register" ? await registerCustomer(form) : await loginCustomer(form);
      if (result.ok) await onSuccess();
      else setError(result.error);
    });
  }

  const register = mode === "register";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`max-h-[92svh] gap-0 overflow-y-auto rounded-2xl bg-white p-6 text-[#111] sm:max-w-[420px] sm:p-7 ${poppinsClass}`}
      >
        <Image src="/brand-symbol.svg" alt="" width={40} height={40} className="size-10" />
        <DialogTitle className="mt-4 text-xl font-semibold text-[#111]">{copy[mode].title}</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-[#666]">{copy[mode].note}</DialogDescription>

        {mode === "forgot" ? (
          <div className="mt-6 space-y-5">
            <div className="flex gap-3 rounded-lg border border-[#e5dfd6] bg-[#faf7f2] p-4 text-sm leading-relaxed text-[#444]">
              <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#6b1a1a]" />
              <p>
                Password reset by email is not ready yet. Write to{" "}
                <a href={`mailto:${supportEmail}?subject=Password help`} className={linkClass}>
                  {supportEmail}
                </a>{" "}
                from the email you signed up with, and we will help you.
              </p>
            </div>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="h-11 w-full rounded-lg border border-[#ddd] text-sm font-semibold text-[#111] transition-colors hover:bg-[#f5f5f5]"
            >
              Back to log in
            </button>
          </div>
        ) : (
          <>
            <div role="group" aria-label="Log in or sign up" className="mt-5 grid grid-cols-2 rounded-lg bg-[#f3f0eb] p-1">
              {(["login", "register"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  onClick={() => switchMode(option)}
                  className="h-9 rounded-md text-sm font-medium text-[#666] transition-colors aria-pressed:bg-white aria-pressed:text-[#111] aria-pressed:shadow-[0_1px_3px_rgb(0_0_0/0.1)]"
                >
                  {option === "login" ? "Log in" : "Sign up"}
                </button>
              ))}
            </div>

            {/* A new form for each mode, so boxes typed in one never carry over to the other. */}
            <form key={mode} onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {register && (
                <Field label="Full name">
                  {(id) => (
                    <div className={boxClass}>
                      <input id={id} name="name" autoComplete="name" required placeholder="Your name" className={inputClass} />
                    </div>
                  )}
                </Field>
              )}
              <Field label="Email">
                {(id) => (
                  <div className={boxClass}>
                    <input
                      id={id}
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="you@example.com"
                      className={inputClass}
                    />
                  </div>
                )}
              </Field>
              {register && (
                <Field label="Mobile number">
                  {(id) => (
                    <div className={boxClass}>
                      <span className="flex h-full items-center border-r border-[#eee] bg-[#faf9f7] px-3 text-sm text-[#555]">+91</span>
                      <input
                        id={id}
                        name="phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        required
                        placeholder="10-digit mobile number"
                        className={inputClass}
                      />
                    </div>
                  )}
                </Field>
              )}
              <Field
                label="Password"
                hint={register ? "At least 8 characters." : undefined}
                aside={
                  !register && (
                    <button type="button" onClick={() => switchMode("forgot")} className={`text-xs ${linkClass}`}>
                      Forgot password?
                    </button>
                  )
                }
              >
                {(id) => (
                  <PasswordInput
                    id={id}
                    name="password"
                    autoComplete={register ? "new-password" : "current-password"}
                    placeholder={register ? "Create a password" : "Your password"}
                  />
                )}
              </Field>
              {register && (
                <>
                  <Field label="Confirm password">
                    {(id) => (
                      <PasswordInput id={id} name="confirmPassword" autoComplete="new-password" placeholder="Type it again" />
                    )}
                  </Field>
                  <label className="flex items-start gap-2.5 text-sm text-[#555]">
                    <input type="checkbox" name="consent" required className="mt-0.5 size-4 shrink-0 accent-[#111]" />
                    <span>
                      I agree to the{" "}
                      <a href="/policies/terms" target="_blank" className={linkClass}>
                        terms
                      </a>{" "}
                      and{" "}
                      <a href="/policies/privacy" target="_blank" className={linkClass}>
                        privacy policy
                      </a>
                      .
                    </span>
                  </label>
                </>
              )}

              {error && (
                <p role="alert" className="flex items-start gap-2 rounded-lg border border-[#f0c9c5] bg-[#fdf3f2] px-3 py-2.5 text-sm text-[#b3261e]">
                  <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={pending}
                className="h-11 w-full rounded-lg bg-[#111] text-sm font-semibold tracking-wide text-white transition-colors hover:bg-[#333] disabled:opacity-60"
              >
                {pending ? "Please wait..." : register ? "Create account" : "Log in"}
              </button>
            </form>

            {googleReady && (
              <>
                <div className="my-5 flex items-center gap-3 text-xs text-[#999]">
                  <span className="h-px flex-1 bg-[#eee]" />
                  or
                  <span className="h-px flex-1 bg-[#eee]" />
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => startTransition(() => loginWithGoogle(`${location.pathname}${location.search}`))}
                  className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[#ddd] bg-white text-sm font-medium text-[#111] transition-colors hover:bg-[#f5f5f5] disabled:opacity-60"
                >
                  <GoogleMark />
                  Continue with Google
                </button>
              </>
            )}

            <p className="mt-5 text-center text-sm text-[#666]">
              {register ? "Already have an account? " : "New to Ganga Handmade? "}
              <button type="button" onClick={() => switchMode(register ? "login" : "register")} className={linkClass}>
                {register ? "Log in" : "Create an account"}
              </button>
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
