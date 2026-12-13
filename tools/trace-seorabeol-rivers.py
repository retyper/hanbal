"""Trace reaches used by the Seorabeol board between gauge stations on its water raster.
Input: seorabeol-layers.npz (WorldCover/Mapzen, same projection as SEORA_PROJ).
Station coordinates: Nakdong Flood Control Office yearbook, table 4-1-5,
https://www.codil.or.kr/filebank/original/EC/OTKCEC230442/OTKCEC230442.pdf
Mangseong bridge: OTKCEC210998 table of stations. Estuary sites: Korean estuary survey, annex 2 (2025).
Traced lower reaches and gauge-to-gauge upper segments describe modern rivers.
"""
import argparse
from pathlib import Path
import numpy as np
import cv2
from scipy.ndimage import distance_transform_edt
from skimage.graph import route_through_array

def degrees(text):
    d,m,s = map(float,text.split("-"))
    return d+m/60+s/3600

# Stations in downstream order, longitude then latitude. The outer map anchors
# extend an inferred channel only where the same raster shows wet pixels.
STATIONS = {
    "HYEONGSAN": [
        ("129-12-02","35-47-17"), ("129-12-05","35-50-17"),
        ("129-14-25","35-55-16"), ("129-15-49","35-58-52"),
        ("129-17-46","35-59-39"), ("129-21-41","36-0-13"),
        ("129-22-19","36-0-42"),
    ],
    "TAEHWA": [
        ("129-9-03","35-32-54"), ("129-12-16","35-34-20"),
        ("129-14-07","35-34-40"), ("129-14-55","35-33-41"),
        ("129-16-31","35-33-14"), ("129-18-33","35-33-09"),
        ("129-20-7.9","35-33-1.43"), ("129-21-37.01","35-32-32.35"),
    ],
}
# Seaward endpoints on the water mask, in longitude and latitude.
OUTLETS = {"HYEONGSAN": (129.402,36.014),
           "TAEHWA": (129.387,35.526)}

def trace(water, points):
    h,w = water.shape
    wet = water >= .45
    outside, nearest = distance_transform_edt(~wet, return_indices=True)
    inside = distance_transform_edt(wet)
    cost = 1 + 10/(1+inside)**2 + 12*outside
    path=[]
    for lon,lat in points:
        x = round((lon-128.85)*w/.8-.5)
        y = round((36.15-lat)*h/.65-.5)
        if outside[y,x]>12:
            raise ValueError(f"control too far from water: {lon},{lat} {outside[y,x]:.1f} pixels")
        end=tuple(int(n) for n in nearest[:,y,x])
        if path:
            top=max(0,min(path[-1][0],end[0])-70)
            left=max(0,min(path[-1][1],end[1])-70)
            window=cost[top:max(path[-1][0],end[0])+71,left:max(path[-1][1],end[1])+71]
            local=lambda p:(p[0]-top,p[1]-left)
            pixels,_=route_through_array(window,local(path[-1]),local(end))
            path.extend((r+top,c+left) for r,c in pixels[1:])
        else:
            path.append(end)
    rows,cols=np.array(path).T
    if np.mean(wet[rows,cols])<.90:
        raise ValueError("Path leaves the water mask")
    xy=cv2.approxPolyDP(np.int32(np.stack((cols,rows),axis=1)),.65,False).reshape(-1,2)
    return [(128.85+(col+.5)*.8/w,36.15-(row+.5)*.65/h) for col,row in xy],np.mean(wet[rows,cols])

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("layers",type=Path)
    args=parser.parse_args()
    water=np.load(args.layers)["water"]
    output=["// Modern mapped water and flood-control stations. See tools/trace-seorabeol-rivers.py.", ""]
    for key, stations in STATIONS.items():
        surveyed=[(degrees(lon),degrees(lat)) for lon,lat in stations]
        # Upstream channels are narrower than the WorldCover water raster.
        # Retain the surveyed gauge coordinates through the unresolved reaches.
        dry_reaches=5 if key=="TAEHWA" else 3
        points=[*surveyed[dry_reaches:],OUTLETS[key]]
        coords,fraction=trace(water,points)
        coords=surveyed[:dry_reaches]+coords
        print(key,len(coords),round(100*fraction,1),"% wet pixels")
        output.append(f"export const {key}: readonly (readonly [number, number])[] = [")
        items=[f"[{lon:.5f}, {lat:.5f}]" for lon,lat in coords]
        output.extend("  "+", ".join(items[n:n+5])+"," for n in range(0,len(items),5))
        output.extend(["]",""])
    dest=Path(__file__).resolve().parents[1]/"src/realm/data/regions/seorabeol-rivers.ts"
    dest.write_text("\n".join(output),encoding="utf-8")
