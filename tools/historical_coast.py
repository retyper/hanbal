"""Remove modern dry ground lying in documented pre-reclamation coastal water."""
import json
from pathlib import Path

import cv2
import numpy as np


def historical_water(bounds, shape):
    west, east, south, north = bounds
    height, width = shape
    data = json.loads(Path(__file__).with_name('historical-coast.json').read_bytes())
    mask = np.zeros(shape, dtype='uint8')
    islands = np.zeros(shape, dtype='uint8')
    extent = np.array([east-west, south-north])
    scale = np.array([width, height]) / extent
    origin = np.array([west, north])
    for bay in data['bays'].values():
        lon0, lat0, lon1, lat1 = bay['bounds']
        if lon1 < west or lon0 > east or lat1 < south or lat0 > north:
            continue
        for kind, target in [('polygons', mask), ('islands', islands)]:
            for polygon in bay[kind]:
                # Subpixel coordinates keep narrow channels and small islands in place.
                rings = [np.rint(((np.asarray(ring) - origin)*scale-.5)*256).astype('int32') for ring in polygon]
                if kind == 'islands' and cv2.contourArea(rings[0]) < 256**2*.5:
                    continue
                # Render holes per polygon, so a subsequent island never erases its neighbor.
                x,y,rw,rh = cv2.boundingRect(rings[0])
                x0,x1=max(0,x//256-1),min(width,(x+rw)//256+2)
                y0,y1=max(0,y//256-1),min(height,(y+rh)//256+2)
                if x0>=x1 or y0>=y1:
                    continue
                local=np.zeros((y1-y0,x1-x0),dtype='uint8')
                cv2.fillPoly(local,rings,1,shift=8,offset=(-x0*256,-y0*256))
                target[y0:y1,x0:x1] |= local
    return mask.astype(bool), islands.astype(bool)


def restore_coast(bounds, classes, elevation):
    marine, islands = historical_water(bounds, classes.shape)
    recovered = islands & (classes == 80)
    classes[recovered] = 30
    elevation[recovered] = np.maximum(2, elevation[recovered])
    removed = marine & ~islands & (classes != 80)
    classes[removed] = 80
    elevation[removed] = 0
    return removed
