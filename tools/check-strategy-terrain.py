"""Check that the shipped WebP and its baked gameplay grid describe the same coast and channels."""
import argparse
import struct
import zlib
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--terrain-dir',type=Path,default=root/'tools/strategy-terrain')
parser.add_argument('--art-dir',type=Path,default=root/'public/realm')
args=parser.parse_args()
cv2.setNumThreads(1)
files=sorted(args.terrain_dir.glob('*.terrain'))
if len(files)!=10: raise SystemExit(f'Expected 10 surfaces, found {len(files)}')
for file in files:
    board=file.stem
    photo=(args.art_dir/'map-world'/(board+'-relief.webp') if board in ('world','south') else args.art_dir/'map-han'/(board+'.webp'))
    data=file.read_bytes()
    magic,w,h,rw,rh=struct.unpack('<4s4H',data[:12])
    raw=zlib.decompress(data[12:])
    count=(w*h+7)//8
    if magic!=b'HBT1' or len(raw)!=count+rw*rh:raise ValueError(f'{board}: terrain grid is invalid')
    mask=np.unpackbits(np.frombuffer(raw[:count],np.uint8),bitorder='little')[:w*h].reshape(h,w)
    with Image.open(photo) as image:
        if image.size!=(w,h):raise ValueError(f'{board}: art and terrain dimensions differ')
        rgb=np.array(image.convert('RGB')).astype(np.int16)
    # The painter uses blue > red on water and red > blue on land.
    # Ignore the blended shoreline and compression fringe, retain interior rivers and lakes.
    ink=rgb[:,:,2]>rgb[:,:,0]
    safe=cv2.erode(mask,np.ones((3,3),np.uint8)).astype(bool)
    dry=cv2.erode(1-mask,np.ones((3,3),np.uint8)).astype(bool)
    fraction=float(ink[safe].mean())
    dry_fraction=float((~ink[dry]).mean())
    print(f'{board}: water {fraction:.5f} ({safe.sum()}px), land {dry_fraction:.5f} ({dry.sum()}px)')
    if min(fraction,dry_fraction)<.985: raise SystemExit(f'{board}: water/land paint and gameplay mask diverged')
