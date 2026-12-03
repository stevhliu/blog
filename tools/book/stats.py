import sys, cv2, numpy as np
for p in sys.argv[1:]:
    im = cv2.imread(p); lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
    L = lab[..., 0]; q = np.percentile(L, [20, 50, 80, 90, 95, 98, 99.5])
    mid = (L > 25) & (L < 75)
    print(p.split('/')[-1].ljust(28), 'L pct 20/50/80/90/95/98/99.5:', ' '.join('%5.1f' % v for v in q), '| mid-tone a %.1f b %.1f share %.3f' % (lab[..., 1][mid].mean(), lab[..., 2][mid].mean(), mid.mean()))
