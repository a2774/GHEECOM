"use client";

import { useActionState, useEffect, useRef } from "react";

import { Input } from "@/components/ui/input";
import { saveAddress } from "@/server/actions/checkout";

const fields = [
  { name: "fullName", label: "Full name", autoComplete: "name", placeholder: "Name of the person receiving it" },
  { name: "phone", label: "Mobile number", autoComplete: "tel", placeholder: "10-digit mobile number", inputMode: "tel" },
  { name: "pincode", label: "PIN code", autoComplete: "postal-code", placeholder: "6 digits", inputMode: "numeric" },
  { name: "state", label: "State", autoComplete: "address-level1", placeholder: "e.g. Uttar Pradesh" },
  { name: "city", label: "City", autoComplete: "address-level2", placeholder: "e.g. Lucknow" },
  { name: "locality", label: "Locality or area", autoComplete: "address-line2", placeholder: "Area, colony or sector" },
  { name: "house", label: "House or building number", autoComplete: "address-line1", placeholder: "Flat, house no., building" },
  { name: "landmark", label: "Landmark (optional)", autoComplete: "off", placeholder: "e.g. near the main market" },
] as const;

const labelClass = "block text-sm font-medium text-[#333]";
const fieldClass =
  "mt-1.5 h-11 rounded-lg border-[#ddd] bg-white px-3 text-[0.95rem] text-[#111] placeholder:text-[#aaa] focus-visible:border-[#111] md:text-[0.95rem]";

export function AddressForm() {
  const [result, action, pending] = useActionState(saveAddress, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (result?.ok) formRef.current?.reset();
  }, [result]);

  return (
    <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <label key={field.name} className={labelClass}>
          {field.label}
          <Input
            name={field.name}
            required={field.name !== "landmark"}
            autoComplete={field.autoComplete}
            placeholder={field.placeholder}
            inputMode={"inputMode" in field ? field.inputMode : undefined}
            className={fieldClass}
          />
        </label>
      ))}
      <label className={labelClass}>
        Address type
        <select
          name="type"
          className="mt-1.5 h-11 w-full rounded-lg border border-[#ddd] bg-white px-3 text-[0.95rem] text-[#111] outline-none focus-visible:border-[#111]"
        >
          <option value="home">Home</option>
          <option value="work">Work</option>
        </select>
      </label>
      {result && !result.ok && (
        <p role="alert" className="text-sm text-[#b3261e] sm:col-span-2">
          {result.error}
        </p>
      )}
      {result?.ok && (
        <p role="status" className="text-sm font-medium text-[#18733c] sm:col-span-2">
          Address saved.
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-11 w-fit rounded-lg bg-[#111] px-6 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-[#333] disabled:opacity-60 sm:col-span-2"
      >
        {pending ? "Saving..." : "Save address"}
      </button>
    </form>
  );
}
