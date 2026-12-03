"""Shared: a mask of the bright lettering and rules on a dark printed page."""
import numpy as np


def text_mask(gray, level=150):
    return (gray > level).astype(np.uint8)
