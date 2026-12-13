"""Verify Sori's tied forehead wrap and uncovered jaw in the six landing frames."""
from pathlib import Path
import argparse
import math
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[2]
CELL = (344, 296)
# Ear registration, scale, head pitch, and old high-knot location, in cel coordinates.
LANDING = [
    (36, (143, 203.5), 1.16, 10, (143, 187)),
    (37, (136, 208), 1.15, 16, (129, 192)),
    (38, (148, 203.5), 1.18, 13, (146, 185)),
    (39, (159.5, 201.5), 1.19, 14, (161, 184)),
    (40, (146, 185), 1.17, 3, (151, 169)),
    (41, (150, 173), 1.17, 4, (155, 157)),
]

def cel(sheet, index):
    w,h=CELL
    x=index%6*w
    y=index//6*h
    return sheet.crop((x,y,x+w,y+h))

def projected(source, ear, scale, angle):
    co=math.cos(math.radians(angle))/(scale*.83)
    si=math.sin(math.radians(angle))/(scale*.83)
    transform=(co,-si,177.5-co*ear[0]+si*ear[1],si,co,171.5-si*ear[0]-co*ear[1])
    return source.transpose(Image.Transpose.FLIP_LEFT_RIGHT).transform(
        CELL,Image.Transform.AFFINE,transform,Image.Resampling.BICUBIC)

def mean_rgb_error(sheet, sample, stencil):
    channels=ImageChops.difference(sheet.convert('RGB'), sample.convert('RGB'))
    return sum(ImageStat.Stat(channels,mask=stencil).mean)/3

def check(file):
    sheet=Image.open(file).convert('RGBA')
    if sheet.size!=(2064,2072):
        raise ValueError(f'Unexpected six-column atlas dimensions: {sheet.size}')
    # The recovery pose (35) is the approved unmasked wrapped head; never sample the bow.
    reference=cel(sheet,35)
    stencils=[]
    for box in [(164,163,178,168),(170,172,175,177)]:
        mask=Image.new('L',CELL)
        mask.paste(255,box)
        stencils.append(mask)
    failures=[]
    for index,ear,scale,angle,(kx,ky) in LANDING:
        dest=cel(sheet,index)
        expected=projected(reference,ear,scale,angle)
        masks=[projected(m,ear,scale,angle).point(lambda v:255 if v>=245 else 0) for m in stencils]
        wrap,jaw=(mean_rgb_error(dest,expected,m) for m in masks)
        knot=dest.getchannel('A').crop((kx-2,ky-1,kx+2,ky+2)).point(lambda v:255 if v>=128 else 0).histogram()[255]
        print(f'cel {index}: wrap error={wrap:.1f}, jaw error={jaw:.1f}, high-knot pixels={knot}')
        if wrap>12 or jaw>18 or knot>3:
            failures.append(index)
    if failures:
        raise SystemExit(f'Sori head continuity failed in cels {failures}')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sheet',type=Path,nargs='?',default=ROOT/'public/realm/raid/ult-sori.webp')
    check(parser.parse_args().sheet)
