import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateSettings } from "@/server/actions/admin-modules";
import { requireAdmin } from "@/server/auth/admin-session";
import { getAdminSettings } from "@/server/services/admin";
import { productTabMaxLength } from "@/server/services/settings";

import { LimitedTextArea } from "./limited-textarea";

export const instant = false;

const inputClass =
  "mt-1.5 h-9 rounded-xl border-slate-200 bg-white px-3 text-xs shadow-2xs focus:border-gray-400";
const labelClass = "block text-xs font-semibold text-slate-700";
const cardClass = "space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className={cardClass}>
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  ...rest
}: {
  label: string;
  name: string;
  defaultValue: string | number;
  type?: string;
} & React.ComponentProps<typeof Input>) {
  return (
    <label className={labelClass}>
      {label}
      <Input name={name} type={type} defaultValue={defaultValue} className={inputClass} {...rest} />
    </label>
  );
}

export default async function AdminSettingsPage() {
  await requireAdmin("owner");
  const settings = await getAdminSettings();
  const { store } = settings;

  return (
    <div className="max-w-3xl space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-slate-950 sm:text-[1.75rem]">
          Store Configuration & Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Delivery, payment methods, showroom details and product page text. Offers, coupons, banners and the
          announcement are under{" "}
          <Link href="/admin/marketing" className="font-semibold text-gray-900 underline underline-offset-2">
            Marketing
          </Link>
          .
        </p>
      </div>

      <form key={JSON.stringify(settings)} action={updateSettings} className="space-y-6">
        <Section title="Storefront Preferences">
          <Field
            label="Brand name (shown as “Brand: …” under every product title)"
            name="brandName"
            maxLength={60}
            defaultValue={settings.brandName}
            placeholder="Leave blank to use Ganga Handmade Export"
          />
          <Field
            label="Flat Shipping Charge Per Order (₹)"
            name="shipping"
            type="number"
            min="0"
            step="0.01"
            defaultValue={settings.shippingPaise / 100}
          />
          <label className="flex cursor-pointer items-center gap-2.5 pt-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              name="codEnabled"
              defaultChecked={settings.codEnabled}
              className="size-4 rounded border-slate-300 accent-[#2f6f57]"
            />
            <span>Enable Cash on Delivery (COD) at checkout</span>
          </label>
        </Section>

        <Section
          title="Delivery Timeline"
          hint="Working days used for the delivery estimate on product pages."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Ready stock: days to dispatch" name="readyDispatchDays" type="number" min="0" defaultValue={settings.readyDispatchDays} />
            <Field label="Made to order: days to weave" name="madeToOrderDays" type="number" min="0" defaultValue={settings.madeToOrderDays} />
            <Field label="Days in transit" name="transitDays" type="number" min="0" defaultValue={settings.transitDays} />
          </div>
        </Section>

        <Section title="Showroom & Contact" hint="Shown in the footer, contact page and the visit-us section. Leave blank to hide.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone" name="phone" defaultValue={store.phone} placeholder="+91 ..." />
            <Field label="WhatsApp number" name="whatsapp" defaultValue={store.whatsapp} placeholder="919876543210" />
            <Field label="Opening hours" name="hours" defaultValue={store.hours} placeholder="Mon to Sat, 10am to 7pm" />
            <Field label="Google Maps link" name="mapUrl" defaultValue={store.mapUrl} placeholder="https://maps.app.goo.gl/..." />
            <Field label="Instagram link" name="instagram" defaultValue={store.instagram} placeholder="https://instagram.com/..." />
            <Field label="YouTube link" name="youtube" defaultValue={store.youtube} placeholder="https://youtube.com/@..." />
          </div>
          <label className={labelClass}>
            Showroom or workshop address
            <textarea
              name="address"
              rows={3}
              maxLength={300}
              defaultValue={store.address}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-2xs focus:border-gray-400 focus:outline-none"
            />
          </label>
        </Section>

        <Section
          title="Product Page Tabs"
          hint="Shown in the Shipping, Return Policies and Description tabs under every product. Up to 120 characters each. Leave a box blank to use the automatic text. Each product's own description is edited on the product."
        >
          <LimitedTextArea
            maxLength={productTabMaxLength}
            label="Shipping"
            name="tabShipping"
            defaultValue={settings.productTabs.shipping}
            placeholder="e.g. Free delivery across India. Ready stock ships in 1-2 working days..."
          />
          <LimitedTextArea
            maxLength={productTabMaxLength}
            label="Return policies"
            name="tabReturns"
            defaultValue={settings.productTabs.returns}
            placeholder="e.g. Returns accepted within 7 days of delivery if the carpet is unused..."
          />
          <LimitedTextArea
            maxLength={productTabMaxLength}
            label="Care instructions (shown under the description)"
            name="tabCare"
            defaultValue={settings.productTabs.care}
            placeholder="e.g. Vacuum gently without the beater bar..."
          />
        </Section>

        <div className="flex justify-end">
          <Button
            type="submit"
            className="h-9 cursor-pointer rounded-full bg-[#2f6f57] px-6 text-xs font-semibold text-white shadow-xs hover:bg-[#265a47]"
          >
            Save Settings
          </Button>
        </div>
      </form>
    </div>
  );
}
