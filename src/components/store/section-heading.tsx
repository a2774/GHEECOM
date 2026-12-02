import { ArrowRight } from "lucide-react";
import Link from "next/link";

const sizes = {
  large: "text-2xl sm:text-[1.75rem]",
  small: "text-xl sm:text-2xl",
} as const;

const tones = {
  dark: "text-[#111]",
  /** For the dark footer. */
  light: "text-white",
} as const;

/**
 * A centred section heading in sentence case (FAQ, enquiry, certificates, footer). The font comes from
 * the page, so it matches the rest of the section. A full stop at the end of the text is dropped.
 */
export function SectionHeading({
  children,
  size = "large",
  tone = "dark",
  className = "",
}: {
  children: string;
  size?: keyof typeof sizes;
  tone?: keyof typeof tones;
  className?: string;
}) {
  return (
    <h2 className={`text-center leading-tight font-semibold text-balance ${sizes[size]} ${tones[tone]} ${className}`}>
      {children.replace(/\.$/, "")}
    </h2>
  );
}

/**
 * The heading row of a home page section, like a shop app: the title and a short line under it on the
 * left, and "View all" on the right when the section leads somewhere.
 */
export function SectionTitleRow({
  title,
  subtitle,
  href,
  linkLabel = "View all",
}: {
  title: string;
  subtitle?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-xl leading-tight font-semibold text-[#111] sm:text-[1.6rem]">{title.replace(/\.$/, "")}</h2>
        {subtitle && <p className="mt-1 text-sm text-[#666] sm:text-[0.95rem]">{subtitle}</p>}
      </div>
      {href && (
        <Link
          href={href}
          prefetch
          className="group flex shrink-0 items-center gap-1 py-1 text-sm font-semibold text-[#111] transition-colors hover:text-[#6b1a1a]"
        >
          {linkLabel}
          <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
