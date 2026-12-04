"""Bake a transparent 5 by 4 repair sheet into the game's registered atlases."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

NFRAMES = 20

def read_frames(path):
    with Image.open(path) as image:
        sheet = image.convert('RGBA')
    if sheet.getchannel('A').getextrema()[0] > 24:
        values = np.array(sheet)
        r,g,b = values[...,:3].astype('int16').transpose(2,0,1)
        matte = (r >= 160) & (b >= 155) & (np.minimum(r,b)-g > 70)
        # An opaque upload must have clean, unmistakable studio magenta outside the cells.
        boundary = np.concatenate((matte[0],matte[-1],matte[:,0],matte[:,-1]))
        if boundary.mean() < .97:
            raise ValueError('Expected an alpha or solid magenta background')
        values[matte,3] = 0
        sheet = Image.fromarray(values)
    frames = []
    for n in range(NFRAMES):
        x,y = n % 5,n // 5
        left, top = round(x*sheet.width/5), round(y*sheet.height/4)
        right, bottom = round((x+1)*sheet.width/5), round((y+1)*sheet.height/4)
        frame = sheet.crop((left,top,right,bottom))
        alpha = frame.getchannel('A')
        bounds = alpha.point(lambda value: 255 if value >= 48 else 0).getbbox()
        if not bounds:
            raise ValueError(f'Frame {n} is blank')
        a,b,c,d = bounds
        if a < 2 or b < 2 or c > frame.width-2 or d > frame.height-2:
            raise ValueError(f'Frame {n} reaches its source cell boundary')
        if c-a < 12 or d-b < 12 or (c-a)*(d-b) < frame.width*frame.height*.014:
            raise ValueError(f'Frame {n} has no usable figure')
        alpha = alpha.point(lambda value: 0 if value < 24 else value)
        frame.putalpha(alpha)
        frames.append(frame.crop((a-1,b-1,c+1,d+1)))
    return frames

def atlas(frames, cw, ch, cols, feet, body_height):
    sheet = Image.new('RGBA',(cw*cols,ch*((NFRAMES+cols-1)//cols)))
    scale = body_height/sorted(frame.height for frame in frames[:4])[2]
    for n,frame in enumerate(frames):
        fit = min(scale, (cw-8)/frame.width, (feet-4)/frame.height)
        normalized = frame.resize((max(1,round(frame.width*fit)),max(1,round(frame.height*fit))),
                                  Image.Resampling.LANCZOS)
        cell_x, cell_y = n%cols*cw, n//cols*ch
        sheet.alpha_composite(normalized,(cell_x+(cw-normalized.width)//2,cell_y+feet-normalized.height))
    return sheet

def preserve_other_cells(draft, path, cols, cw, ch, frames):
    with Image.open(path) as img:
        old = img.convert('RGBA')
    if old.size != draft.size:
        raise ValueError('Existing atlas dimensions changed')
    for i in frames:
        x,y = (i%cols)*cw, (i//cols)*ch
        old.paste(draft.crop((x,y,x+cw,y+ch)),(x,y))
    return old

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('width',type=int)
    parser.add_argument('height',type=int)
    parser.add_argument('feet',type=int)
    parser.add_argument('body',type=int)
    parser.add_argument('--hd',nargs=3,type=int,metavar=('WIDTH','HEIGHT','COLS'))
    parser.add_argument('--previous',type=Path)
    parser.add_argument('--frames',nargs='+',type=int)
    args = parser.parse_args()
    if bool(args.previous) != bool(args.frames):
        parser.error('--previous and --frames must be used together')
    if args.frames and (len(set(args.frames)) != len(args.frames) or any(n<0 or n>=NFRAMES for n in args.frames)):
        parser.error('Expected distinct zero-based frames from 0 through 19')
    frames = read_frames(args.source)
    base = atlas(frames,args.width,args.height,NFRAMES,args.feet,args.body)
    hd = None
    if args.hd:
        width,height,cols = args.hd
        hd = atlas(frames,width,height,cols,round(args.feet*height/args.height),round(args.body*height/args.height))
    if args.frames:
        base = preserve_other_cells(base,args.previous,NFRAMES,args.width,args.height,args.frames)
        if hd is not None:
            path = args.previous.with_stem(args.previous.stem+'_hd')
            hd = preserve_other_cells(hd,path,cols,width,height,args.frames)
    outputs = [(args.output,base)]
    if hd is not None:
        outputs.append((args.output.with_stem(args.output.stem+'_hd'),hd))
    # Validate and encode the whole pair before the workflow can see either.
    for target,_ in outputs:
        if target.exists():
            raise FileExistsError(target)
    for target,image in outputs:
        image.save(target.with_suffix('.pending.png'))
    for target,_ in outputs:
        target.with_suffix('.pending.png').rename(target)

if __name__ == '__main__':
    main()
