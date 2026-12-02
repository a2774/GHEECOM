import { Poppins } from "next/font/google";

/**
 * The clean geometric face used on product pages, like the reference store. Each weight is its own
 * file that the page downloads first, so only the four weights the pages use are listed.
 */
export const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});

// "Rupee Fallback" comes first so the rupee sign is drawn by a font already on the device instead
// of downloading Poppins' large Devanagari file for one character (see globals.css).
/** Classes that switch a section, headings included, to Poppins. */
export const poppinsClass = `${poppins.variable} font-[family-name:Rupee_Fallback,var(--font-poppins)] [&_:is(h1,h2,h3)]:font-[family-name:Rupee_Fallback,var(--font-poppins)]`;
