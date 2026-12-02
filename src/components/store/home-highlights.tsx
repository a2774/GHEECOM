import { Gem, Ruler, ShieldCheck, Truck } from "lucide-react";

const highlights = [
  { icon: Gem, title: "Handmade by artisans", note: "Woven in Bhadohi, India" },
  { icon: Ruler, title: "Custom sizes", note: "Made to fit your room" },
  { icon: Truck, title: "Delivery across India", note: "Packed with care" },
  { icon: ShieldCheck, title: "Secure payments", note: "UPI, cards and net banking" },
];

/** The four reasons to buy here, in a white strip right under the banner, like a shop app's promise bar. */
export function HomeHighlights() {
  return (
    <section aria-label="Why shop with us" className="border-b border-[#ece7df] bg-white">
      <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-5 px-4 py-5 sm:px-6 lg:grid-cols-4 lg:px-8 lg:py-6">
        {highlights.map(({ icon: Icon, title, note }) => (
          <li key={title} className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f6f1e8]">
              <Icon aria-hidden="true" className="size-5 text-[#6b1a1a]" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block text-[0.82rem] leading-snug font-semibold text-[#111] sm:text-sm">{title}</span>
              <span className="block text-xs text-[#777]">{note}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
