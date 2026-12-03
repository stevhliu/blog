# Book photos

Scripts that turn phone photos of a paperback's spine and back into the
flat, graded images `Book3D` puts on the model
(`app/components/currently-reading.tsx`). The front is the publisher's
scan and needs none of this.

They run in the miniature pipeline's Python environment, which has OpenCV
and NumPy. Work in a scratch folder and copy only the final WebP files
into `public/images`.

## Taking the photos

Lay the book on a plain light surface and shoot straight down, with the
head of the book at the top of the frame. Keep all four corners of the
face in the frame. A light surface matters because `flatten.py` finds the
face as the largest dark region.

## Steps

Convert each DNG to PNG first.

```bash
sips -s format png IMG_0001.DNG --out spine.png
```

1. `flatten.py in.png out.png out_w out_h` finds the face's four corners
   and squares it with a perspective warp. It prints the side lengths.
   The spine's width over its length, times the book's height in
   millimetres, is the thickness. Check the `-debug.jpg` it writes.
2. `dewarp.py in.png out.png edge_y0 edge_y1 band...` levels the text on a
   back cover whose card curled. Each band is `y0,y1,x0,x1,slices` as
   fractions of the page, around a block of lines. The two edge rows are
   pixel rows on a justified paragraph, used to centre the block. Skip
   this for a spine.
3. `ground.py in.png out.png [open_px] [sigma_px]` takes a black cover's
   ground back to black, which also removes glare. It only suits a cover
   whose ground is one dark colour. A patterned ground (the dots on
   Prelude to Foundation) needs the glare measured on a uniform panel
   instead.
4. `grade.py in.png scan.png out.png pedestal_L trim out_w out_h [trim_x]`
   sets the lettering to neutral white, moves the line pattern's hue to
   the scan's, trims the edges, and resizes.
5. `stats.py a.png b.png ...` prints lightness percentiles and mid-tone
   hue, to compare a result with the scan.

Then write WebP with sharp at quality 86.

## Sizes

Make every final image's width and height multiples of 32. The book is
drawn far smaller than its images, from copies the GPU makes by halving
them, and halving an odd size drops a row or column each time. A cover
1022 pixels wide had its thin lettering broken up on a 1x screen. The
sizes in use are 1024 × 1536 for the cover, 224 × 1536 for the spine and
928 × 1536 for the back. The model crops each image to its face, so a
slightly different shape is fine.

## Forward the Foundation, as run

Paths shortened. Work was at twice the final size until the last step.

```bash
python flatten.py spine.png spine-flat.png 454 3056
python flatten.py back.png back-flat.png 1852 3056
python dewarp.py back-flat.png back-dewarped.png 937 1885 0.06,0.24,0.08,0.92,16 0.26,0.70,0.08,0.92,16 0.73,0.77,0.1,0.9,10 0.83,0.99,0.03,0.42,5
python ground.py back-dewarped.png back-ground.png
python ground.py spine-flat.png spine-ground.png 25 40
python grade.py back-ground.png cover.png back-final.png 9 0.006 928 1536
python grade.py spine-ground.png cover.png spine-final.png 5 0.004 224 1536 0.03
```
