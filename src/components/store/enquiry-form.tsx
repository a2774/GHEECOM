"use client";

import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ENQUIRY_TYPES, type EnquiryTypeKey } from "@/lib/catalog-taxonomy";

const defaultTypes: EnquiryTypeKey[] = ["custom", "bulk"];

const fieldClass =
  "h-11 rounded-lg border-[#ddd] bg-white px-3 text-[0.95rem] text-[#111] placeholder:text-[#aaa] focus-visible:border-[#111] md:text-[0.95rem]";

type Status = "idle" | "saving" | "done" | "error";

export function EnquiryForm({
  types = defaultTypes,
  placeholder = "Room size and what you have in mind",
}: {
  types?: EnquiryTypeKey[];
  placeholder?: string;
}) {
  const enquiryTypes = types.map((value) => ({ value, label: ENQUIRY_TYPES[value] }));
  const [type, setType] = useState<EnquiryTypeKey>(types[0]);
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        name: form.get("name"),
        phone: form.get("phone"),
        message: form.get("message"),
      }),
    }).catch(() => null);
    setStatus(response?.ok ? "done" : "error");
  }

  if (status === "done") {
    return (
      <p className="rounded-xl border border-[#ebe6df] bg-white p-6 text-base leading-relaxed text-[#111]">
        Thank you. We have your enquiry and will be in touch.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3 rounded-xl border border-[#ebe6df] bg-white p-5 sm:p-6">
      {enquiryTypes.length > 1 && (
      <div className="flex flex-wrap gap-2">
        {enquiryTypes.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={type === value}
            onClick={() => setType(value)}
            className="h-10 rounded-full border border-[#ddd] px-4 text-sm font-medium text-[#444] transition-colors hover:border-[#111] aria-pressed:border-[#111] aria-pressed:bg-[#111] aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      )}
      <Input name="name" required autoComplete="name" aria-label="Your name" placeholder="Your name" className={fieldClass} />
      <Input
        name="phone"
        type="tel"
        required
        autoComplete="tel"
        aria-label="Phone number"
        placeholder="Phone number"
        className={fieldClass}
      />
      <textarea
        name="message"
        required
        rows={3}
        aria-label={placeholder}
        placeholder={placeholder}
        className="w-full rounded-lg border border-[#ddd] bg-white px-3 py-2.5 text-[0.95rem] text-[#111] outline-none placeholder:text-[#aaa] focus-visible:border-[#111]"
      />
      <Button
        type="submit"
        disabled={status === "saving"}
        className="h-12 w-full rounded-lg bg-[#111] text-sm font-semibold tracking-wide text-white uppercase hover:bg-[#333]"
      >
        {status === "saving" ? "Sending..." : "Send enquiry"}
      </Button>
      <p className={`text-sm ${status === "error" ? "text-[#b3261e]" : "text-[#777]"}`} role={status === "error" ? "alert" : undefined}>
        {status === "error"
          ? "Please add your name, phone number and a short message."
          : "We use these details only to reply to your enquiry."}
      </p>
    </form>
  );
}
