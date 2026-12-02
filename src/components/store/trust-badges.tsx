import { Banknote, Gem, ShieldCheck, Truck } from "lucide-react";

/**
 * Four small promises under the buy buttons, in one compact row like a shop app. Each one is true for
 * this store: delivery and cash on delivery follow the owner's settings.
 */
export function TrustBadges({ freeShipping, cashOnDelivery }: { freeShipping: boolean; cashOnDelivery: boolean }) {
  const badges = [
    { icon: Gem, title: "Handmade in India" },
    { icon: Truck, title: freeShipping ? "Free delivery" : "Pan-India delivery" },
    { icon: ShieldCheck, title: "Secure payments" },
    cashOnDelivery ? { icon: Banknote, title: "Cash on delivery" } : { icon: Gem, title: "Quality checked" },
  ];

  return (
    <ul className="mt-5 grid grid-cols-4 gap-2 rounded-xl border border-[#eee6da] bg-[#faf7f2] px-2 py-3.5">
      {badges.map(({ icon: Icon, title }) => (
        <li key={title} className="flex flex-col items-center gap-1.5 text-center">
          <span className="flex size-9 items-center justify-center rounded-full bg-white ring-1 ring-[#e6dccd]">
            <Icon className="size-[1.1rem] text-[#6b1a1a]" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="text-[0.7rem] leading-tight font-medium text-[#3a3633] sm:text-xs">{title}</span>
        </li>
      ))}
    </ul>
  );
}
