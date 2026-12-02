import { ProductPhoto } from "./product-photo";
import { RugIllustration, rugPaletteFor } from "./rug-illustration";

/**
 * A small square picture of an ordered product, for the checkout summary and for the order lists and
 * pages (the customer's and the owner's). It shows the product's main photo, or the carpet drawing when the
 * product has no photo. The name is written next to it, so the picture itself is decorative.
 */
export function OrderItemPhoto({
  imageId,
  color,
  className = "size-16",
}: {
  imageId: string | null;
  color: string;
  /** The size, for example "size-16". */
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted ${className}`}
    >
      {imageId ? (
        <ProductPhoto publicId={imageId} alt="" sizes="96px" className="object-cover" />
      ) : (
        <RugIllustration palette={rugPaletteFor(color)} className="h-5/6" />
      )}
    </span>
  );
}
