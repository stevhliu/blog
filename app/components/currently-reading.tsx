import { Book3D, type Book } from "./book-3d";

/**
 * "What I'm reading" for the home page, under the coffee: the book in 3D,
 * in the same viewer as the pouch (Book3D, built on SkyLitModel). To
 * change the book, update the values below. The images are optional; put
 * them in public/images and set `cover`, `spine` and `back`, or leave any
 * out and Book3D draws a stand-in. Each is cropped to its face, so a loose
 * crop is fine. Make each image's width and height multiples of 32 (the
 * three here are 1024, 224 and 928 wide by 1536 tall). The book is drawn
 * far smaller than its images, from copies the GPU makes by halving, and
 * halving an odd size drops a row or column each time: a cover 1022 wide
 * (511, then 255, then 127) had its thin lettering broken up on a 1x
 * screen, where the same cover at 1024 is clean. Trim sizes are on the
 * publisher's page, in millimetres; `color` is the cover's background,
 * used for the stand-ins and the card's edge on the pages.
 *
 * Forward the Foundation is the Del Rey mass-market paperback (ISBN-13
 * 978-0-553-56507-2, from the barcode): the standard 4¼ × 6⅞ inch trim, and
 * 26mm thick, measured from the spine photo (the spine is 0.149 of the
 * height). The cover is the publisher's scan of the trade edition, a
 * little wider than that trim, so its sides are cropped. The spine and
 * back are phone photos, each flattened with a perspective warp from its
 * four corners. The back's card curled, so its text still fanned inside
 * the squared outline (lines 12px out of level one way at the top and
 * 10px the other way at the bottom); every text line and rule was tracked
 * and one smooth surface fitted through all of them, then the photo was
 * remapped so each line is level and the block is centred. The cover is
 * black, so whatever its ground read in the photo was light added on top
 * (table light, and a glare patch down the back's right side): the ground
 * was found by an opening, smoothed, and subtracted in linear light. Both
 * were then graded to the scan: the lettering set to neutral white, and
 * the line pattern's hue moved to the scan's.
 */
const BOOK: Book = {
  title: "Forward the Foundation",
  author: "Isaac Asimov",
  cover: "/images/forward-the-foundation.webp",
  spine: "/images/forward-the-foundation-spine.webp",
  back: "/images/forward-the-foundation-back.webp",
  width: 106,
  height: 175,
  thickness: 26,
  color: "#020306",
  ink: "#f2f4f7",
};
// Amazon's product pages for books are keyed by ISBN-10; this is the
// mass-market edition's.
const LINK = "https://www.amazon.com/dp/0553565079";
const ALT = `The book ${BOOK.title} by ${BOOK.author}. Drag to turn it; click it, then scroll to zoom in.`;

export function CurrentlyReading() {
  return (
    <section aria-labelledby="reading-heading" className="flex w-[300px] max-w-full flex-col gap-4">
      <Book3D book={BOOK} alt={ALT} className="drink-model" />
      <div className="text-center text-[14px] leading-[20px] text-[var(--color-text)]">
        <h2 id="reading-heading" className="m-0 inline text-[14px] font-normal opacity-70">
          What&rsquo;s on the nightstand?
        </h2>{" "}
        <a href={LINK} target="_blank" rel="noopener noreferrer" className="nav-link no-underline text-inherit">
          {BOOK.title}
        </a>
      </div>
    </section>
  );
}
