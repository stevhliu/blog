"""Find a dark book face on a light table and flatten it with a perspective warp.

usage: flatten.py in.png out.png out_w out_h [thresh]
The face's four corners are found from the largest dark region; the photo is
upright (head of the book at the top).
Prints the corners and side lengths; writes a debug overlay next to out.
"""
import sys
import cv2
import numpy as np

src, out, ow, oh = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
thresh = int(sys.argv[5]) if len(sys.argv) > 5 else 90
img = cv2.imread(src)
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
blur = cv2.GaussianBlur(gray, (0, 0), 6)
dark = (blur < thresh).astype(np.uint8) * 255
dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((61, 61), np.uint8))
dark = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((41, 41), np.uint8))
contours, _ = cv2.findContours(dark, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
c = max(contours, key=cv2.contourArea)
hull = cv2.convexHull(c)
# Four corners: fit a line to each side of the hull, split by the min-area
# rectangle's sides, and intersect neighbours.
rect = cv2.minAreaRect(hull)
box = cv2.boxPoints(rect)
pts = c.reshape(-1, 2).astype(np.float32)
lines = []
for i in range(4):
    a, b = box[i], box[(i + 1) % 4]
    d = (b - a) / np.linalg.norm(b - a)
    n = np.array([-d[1], d[0]])
    dist = np.abs((pts - a) @ n)
    along = (pts - a) @ d
    length = np.linalg.norm(b - a)
    sel = (dist < 0.04 * min(rect[1])+12) & (along > 0.12 * length) & (along < 0.88 * length)
    vx, vy, x0, y0 = cv2.fitLine(pts[sel], cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
    lines.append((np.array([x0, y0]), np.array([vx, vy])))
def meet(l1, l2):
    (p, d), (q, e) = l1, l2
    t = np.linalg.solve(np.stack([d, -e], 1), q - p)
    return p + t[0] * d
corners = np.array([meet(lines[i - 1], lines[i]) for i in range(4)], np.float32)
# Order: top-left, top-right, bottom-right, bottom-left in the photo.
s = corners.sum(1); df = corners[:, 0] - corners[:, 1]
tl, br, tr, bl = corners[s.argmin()], corners[s.argmax()], corners[df.argmax()], corners[df.argmin()]
print("corners tl tr br bl", tl.round(1), tr.round(1), br.round(1), bl.round(1))
print("sides top %.0f bottom %.0f left %.0f right %.0f" % (np.linalg.norm(tr - tl), np.linalg.norm(br - bl), np.linalg.norm(bl - tl), np.linalg.norm(br - tr)))
dst = np.array([[0, 0], [ow, 0], [ow, oh], [0, oh]], np.float32)
srcq = np.array([tl, tr, br, bl], np.float32)
M = cv2.getPerspectiveTransform(srcq, dst)
cv2.imwrite(out, cv2.warpPerspective(img, M, (ow, oh), flags=cv2.INTER_LANCZOS4))
dbg = img.copy()
cv2.polylines(dbg, [np.array([tl, tr, br, bl], np.int32)], True, (0, 0, 255), 6)
cv2.imwrite(out.replace(".png", "-debug.jpg"), cv2.resize(dbg, None, fx=0.3, fy=0.3))
