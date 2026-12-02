import Image from "next/image";

import { sectionY } from "@/lib/section-spacing";

import { SectionTitleRow } from "./section-heading";

const spaces = [
  {
    photo: "/images/lifestyle-living-room.jpg",
    alt: "Bright modern living room with two sofas",
    label: "Living room",
    className: "lg:col-span-2",
  },
  {
    photo: "/images/lifestyle-quiet-corner.jpg",
    alt: "Quiet corner with a sofa and round coffee table",
    label: "Quiet corners",
    className: "",
  },
];

export function Lifestyle() {
  return (
    <section id="spaces" className="scroll-mt-24">
      <div className={`mx-auto max-w-7xl px-4 ${sectionY} sm:px-6 lg:px-8`}>
        <SectionTitleRow title="At home in every room" subtitle="See how our carpets bring warmth to real homes" />
        <div className="mt-5 grid gap-3 sm:gap-4 lg:grid-cols-3">
          {spaces.map(({ photo, alt, label, className }) => (
            <figure
              key={photo}
              className={`group relative aspect-[4/3] overflow-hidden rounded-xl bg-muted lg:aspect-auto lg:h-[460px] ${className}`}
            >
              <Image
                src={photo}
                alt={alt}
                fill
                sizes="(min-width: 1024px) 66vw, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none"
              />
              <figcaption className="absolute bottom-4 left-4 rounded-full bg-white/95 px-4 py-1.5 text-sm font-medium text-[#111] shadow-sm">
                {label}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
