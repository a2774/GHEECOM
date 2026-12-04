"use client";

import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Status = "idle" | "saving" | "done" | "error";

export function NewsletterForm() {
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    const response = await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: new FormData(event.currentTarget).get("email") }),
    }).catch(() => null);
    setStatus(response?.ok ? "done" : "error");
  }

  if (status === "done") {
    return <p className="text-sm text-white/80">Thank you. You are on the list.</p>;
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="flex gap-2">
        <Input
          type="email"
          name="email"
          required
          aria-label="Email address"
          placeholder="you@example.com"
          aria-invalid={status === "error"}
          className="h-10 rounded-lg border-white/20 bg-white/5 px-3.5 text-sm text-primary-foreground placeholder:text-white/45 md:text-sm"
        />
        <Button
          type="submit"
          disabled={status === "saving"}
          className="h-10 rounded-lg bg-primary-foreground px-5 text-sm font-medium text-primary hover:bg-white"
        >
          Join
        </Button>
      </div>
      <p className="mt-2 text-xs text-white/55" role={status === "error" ? "alert" : undefined}>
        {status === "error"
          ? "That did not work. Check your email and try again."
          : "New pieces and stories by email. Unsubscribe any time."}
      </p>
    </form>
  );
}
