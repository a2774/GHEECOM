import { ArrowRight } from "lucide-react";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import Link from "next/link";

import { ROOM_PHOTOS, ROOMS } from "@/lib/catalog-taxonomy";
import { describeDbError } from "@/lib/db-error";
import { poppinsClass } from "@/lib/fonts/poppins";
import { roomPhotoBlur } from "@/lib/room-photo-blur";
import { sectionTop } from "@/lib/section-spacing";
import { listRoomCovers } from "@/server/services/catalog";

import { ProductPhoto } from "./product-photo";
import { SectionTitleRow } from "./section-heading";

// Throws on failure so a database error is never cached as "no rooms".
async function loadRooms() {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  return listRoomCovers();
}

type RoomCard = { slug: string; name: string; photo: string | null; coverId: string | null };

// Ready-sized copies made by scripts/make-room-photos.mjs (AVIF, with WebP for older browsers), served
// as plain files. The image optimiser made every size on the first visit, which took seconds each, so
// the cards stayed empty after a restart or a new deploy.
const roomWidths = [400, 640, 900] as const;
const roomSizes = "(min-width: 1024px) 25vw, 50vw";

function roomSrcSet(photo: string, extension: "avif" | "webp") {
  const base = photo.replace(/\.jpg$/, "");
  return roomWidths.map((width) => `${base}-${width}.${extension} ${width}w`).join(", ");
}

/** A room photo that shows its blurred colours at once and sharpens as soon as the file arrives. */
function RoomPhoto({ photo, blur }: { photo: string; blur: string }) {
  return (
    <picture>
      <source type="image/avif" srcSet={roomSrcSet(photo, "avif")} sizes={roomSizes} />
      {/* A plain <img> on purpose: the files are already resized and converted. */}
      <img
        src={`${photo.replace(/\.jpg$/, "")}-640.webp`}
        srcSet={roomSrcSet(photo, "webp")}
        sizes={roomSizes}
        alt=""
        width={640}
        height={800}
        loading="lazy"
        decoding="async"
        style={{ backgroundImage: `url(${blur})`, backgroundSize: "cover" }}
        className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
      />
    </picture>
  );
}

/**
 * "Shop by room": a photo card for each room (living room, bedroom and so on), four to a line and
 * the next four below, with the room's name on top and a "View all" button at the bottom. A click
 * opens the shop filtered to that room, which lists every product tagged with it.
 *
 * A room with a photo in ROOM_PHOTOS always shows. A room without one shows a real photo of one of
 * its products, and only when a product is tagged with it, so there is never a placeholder.
 */
export async function ShopByRoom() {
  let covers: Awaited<ReturnType<typeof loadRooms>> = [];
  try {
    covers = await loadRooms();
  } catch (error) {
    console.error(`Could not load the rooms: ${describeDbError(error)}`);
  }

  // The room photos are read here, outside the cache, so a changed photo shows up straight away.
  const rooms = ROOMS.flatMap(({ slug, name }): RoomCard[] => {
    const photo = ROOM_PHOTOS[slug] ?? null;
    if (photo) return [{ slug, name, photo, coverId: null }];
    const coverId = covers.find((cover) => cover.slug === slug)?.coverId ?? null;
    return coverId ? [{ slug, name, photo: null, coverId }] : [];
  });
  if (rooms.length === 0) return null;

  return (
    <section id="rooms" className="scroll-mt-32">
      <div className={`mx-auto max-w-7xl px-4 ${sectionTop} sm:px-6 lg:px-8`}>
        <SectionTitleRow title="Shop by room" subtitle="The right carpet for every space in your home" />
        <ul className={`mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 ${poppinsClass}`}>
          {rooms.map(({ slug, name, coverId, photo }) => (
            <li key={slug}>
              <Link
                href={`/products?room=${slug}`}
                className="group relative block aspect-[4/5] overflow-hidden rounded-xl bg-muted text-white"
              >
                {photo && roomPhotoBlur[slug] ? (
                  <RoomPhoto photo={photo} blur={roomPhotoBlur[slug]} />
                ) : photo ? (
                  <Image
                    src={photo}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                  />
                ) : coverId ? (
                  <ProductPhoto
                    publicId={coverId}
                    alt=""
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                  />
                ) : null}
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
                <div className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4">
                  <h3 className="text-base leading-tight font-semibold text-white sm:text-lg">{name}</h3>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-white/85">
                    Shop now
                    <ArrowRight aria-hidden="true" className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
