"""Write the offline terrain grid from the exact water and elevation used by the map painter."""
import math
import struct
import zlib
from pathlib import Path

import cv2
import numpy as np


def write_terrain(directory, board, bounds, elevation, land, water):
    west, east, south, north = bounds
    height, width = water.shape
    if land.shape != water.shape or elevation.shape != water.shape or not np.isfinite(elevation).all():
        raise ValueError(f'{board}: inconsistent or invalid map layers')
    metres_x = (east-west)*111320*math.cos(math.radians((south+north)/2))/width
    metres_y = (north-south)*111320/height
    def blur(radius):
        return cv2.GaussianBlur(elevation, (0, 0), radius/metres_x, sigmaY=radius/metres_y)
    local = blur(240)
    crest = np.clip((local-blur(1550)-15)/105, 0, 1)
    upland = np.clip((local-90)/340, 0, 1)
    weight = np.where(land, .30*upland + .70*crest, 0)
    rw, rh = 128, round(128*height/width)
    ridges = np.rint(cv2.resize(weight, (rw,rh), interpolation=cv2.INTER_AREA)*255).astype('uint8')
    wet = np.packbits(water >= .5, bitorder='little')
    blob = struct.pack('<4s4H', b'HBT1', width, height, rw, rh) + zlib.compress(wet.tobytes()+ridges.tobytes(), 9)
    target = Path(directory) / (board+'.terrain')
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix('.terrain.tmp')
    tmp.write_bytes(blob)
    tmp.replace(target)
