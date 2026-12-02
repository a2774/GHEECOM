import { ArrowRight } from "lucide-react";
import Link from "next/link";

// The hero photo is served as ready-made files from public/images/hero (AVIF with a WebP fallback, four
// widths), not through the image optimizer. The optimizer has to make each size on the first visit, and
// until then the top of the page used to stay black. A static file is there at once and a CDN keeps it.
const widths = [750, 1080, 1440, 1920] as const;
const srcSet = (extension: "avif" | "webp") => widths.map((width) => `/images/hero/hero-${width}.${extension} ${width}w`).join(", ");

// A 32 px wide, blurred copy of the same photo (about 0.5 KB). It is the background of the <img>, so the
// very first frame shows the picture's colours and the photo sharpens when the real file arrives.
const blurredPhoto =
  "data:image/jpeg;base64,/9j/2wBDAA4KCw0LCQ4NDA0QDw4RFiQXFhQUFiwgIRokNC43NjMuMjI6QVNGOj1OPjIySGJJTlZYXV5dOEVmbWVabFNbXVn/2wBDAQ8QEBYTFioXFypZOzI7WVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVlZWVn/wAARCAASACADASIAAhEBAxEB/8QAGAAAAwEBAAAAAAAAAAAAAAAAAAMFBAb/xAAjEAACAgEEAAcAAAAAAAAAAAABAgADEQQFEiETIiMxQVGR/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAMC/8QAGREBAQADAQAAAAAAAAAAAAAAAAECETFB/9oADAMBAAIRAxEAPwDt7ccSJltsHh+mQT8zm9VvNouYFiEjdu1FlykAHDHMlapMVVHYkh8SdbqnXVccApE6y22m/wAlbHMXRWbbuZbDfRjZcb1jvUHjkAy9tSgKOh7QhDc4ouqkdqPyRLABe2BjuEIPH//Z";

/**
 * The banner at the top of the home page: a room photo with the promise of the shop and two clear
 * actions. It is tall enough to set the mood but leaves the next section in view, like a shop app.
 */
export function Hero() {
  return (
    // The background colour is the photo's average colour, so nothing near-black shows while it loads.
    <section className="relative flex min-h-[560px] items-end overflow-hidden bg-[#b6a898] text-white sm:min-h-[620px] lg:min-h-[680px]">
      <picture>
        <source type="image/avif" srcSet={srcSet("avif")} sizes="100vw" />
        {/* A plain <img> on purpose: the files are already resized and converted. */}
        <img
          src="/images/hero/hero-1080.webp"
          srcSet={srcSet("webp")}
          sizes="100vw"
          alt="Sunlit living room with a patterned carpet"
          width={1920}
          height={1080}
          decoding="async"
          style={{ backgroundImage: `url(${blurredPhoto})`, backgroundSize: "cover" }}
          className="absolute inset-0 size-full object-cover"
        />
      </picture>
      {/* Darker where the words are (the bottom on a phone, the left on a wide screen), so they read clearly. */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/10 sm:bg-gradient-to-r sm:from-black/70 sm:via-black/35 sm:to-black/5" />
      <div className="relative mx-auto w-full max-w-7xl px-4 pt-40 pb-12 sm:px-6 lg:px-8 lg:pb-20">
        <div className="max-w-xl">
          <p className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-medium tracking-wide text-white backdrop-blur-sm">
            Handmade in Bhadohi, India
          </p>
          {/* The headline is the biggest text on the page, so it is shown at once, with no fade-in. */}
          <h1 className="mt-4 text-[2.6rem] leading-[1.05] font-semibold sm:text-6xl lg:text-7xl">A softer way to live.</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-white/85 sm:text-lg">
            Hand-knotted and hand-tufted carpets, woven by artisans and delivered to your door.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/products"
              prefetch
              className="group inline-flex h-12 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold tracking-wide text-[#111] uppercase transition-colors hover:bg-[#f0ece6]"
            >
              Shop carpets
              <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/services/custom-carpets"
              className="inline-flex h-12 items-center rounded-lg border border-white/70 px-6 text-sm font-semibold tracking-wide text-white uppercase transition-colors hover:bg-white/10"
            >
              Custom size
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
