"""Bake a transparent 5 by 4 repair sheet into the game's registered atlases."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

NFRAMES = 20
HD_UPSCALE_MAX = 1.3

def key_magenta(sheet):
    values = np.array(sheet)
    r, g, b = values[..., :3].astype('int16').transpose(2, 0, 1)
    saturation = np.minimum(r, b) - g
    matte = (r >= 160) & (b >= 155) & (saturation > 70)
    boundary = np.concatenate((matte[0], matte[-1], matte[:, 0], matte[:, -1]))
    if boundary.mean() < .97:
        raise ValueError('Expected an alpha or solid magenta background')
    values[matte, 3] = 0

    # Feather only chroma spill near the removed matte, leaving the sprite's interior colors alone.
    expanded = Image.fromarray(matte.astype('uint8') * 255).filter(ImageFilter.MaxFilter(7))
    near_matte = (np.array(expanded) > 0) & ~matte
    spill = near_matte & (saturation > 13) & (4 * b >= 3 * r)
    opacity = 1 - np.clip((saturation[spill] - 8) / 60, 0, 1)
    values[spill, 3] = np.rint(values[spill, 3] * opacity).astype('uint8')
    values[spill, 2] = np.minimum(b[spill], g[spill] + 8)
    return Image.fromarray(values)

def read_frames(path, cols=5, rows=4):
    with Image.open(path) as image:
        sheet = image.convert('RGBA')
    if sheet.getchannel('A').getextrema()[0] > 24:
        sheet = key_magenta(sheet)
    frames = []
    for n in range(cols * rows):
        x,y = n % cols,n // cols
        left, top = round(x*sheet.width/cols), round(y*sheet.height/rows)
        right, bottom = round((x+1)*sheet.width/cols), round((y+1)*sheet.height/rows)
        frame = sheet.crop((left,top,right,bottom))
        alpha = frame.getchannel('A')
        cutoff = 48 if (cols,rows) == (5,4) else 80
        bounds = alpha.point(lambda value: 255 if value >= cutoff else 0).getbbox()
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

def atlas(frames, cw, ch, cols, feet, body_height, maximum):
    sheet = Image.new('RGBA',(cw*cols,ch*((NFRAMES+cols-1)//cols)))
    scale = min(maximum, body_height/sorted(frame.height for frame in frames[:4])[2])
    scales = []
    for n,frame in enumerate(frames):
        fit = min(scale, (cw-8)/frame.width, (feet-4)/frame.height)
        scales.append(fit)
        normalized = frame.resize((max(1,round(frame.width*fit)),max(1,round(frame.height*fit))),
                                  Image.Resampling.LANCZOS)
        cell_x, cell_y = n%cols*cw, n//cols*ch
        sheet.alpha_composite(normalized,(cell_x+(cw-normalized.width)//2,cell_y+feet-normalized.height))
    return sheet, max(scales)

def preserve_other_cells(draft, path, cols, cw, ch, frames):
    with Image.open(path) as img:
        old = img.convert('RGBA')
    if old.size != draft.size:
        raise ValueError('Existing atlas dimensions changed')
    for i in frames:
        x,y = (i%cols)*cw, (i//cols)*ch
        old.paste(draft.crop((x,y,x+cw,y+ch)),(x,y))
    return old

def patch_atlas(path, frames, destinations, cw, ch, cols, feet, maximum):
    with Image.open(path) as img:
        atlas = img.convert('RGBA')
    if atlas.size != (cols*cw, ch*((NFRAMES+cols-1)//cols)):
        raise ValueError('Existing atlas dimensions changed')
    scales = []
    for part, n in zip(frames, destinations):
        x, y = (n%cols)*cw, (n//cols)*ch
        old = atlas.crop((x, y, x+cw, y+ch)).getchannel('A')
        bounds = old.point(lambda value: 255 if value >= 48 else 0).getbbox()
        if not bounds:
            raise ValueError(f'Existing frame {n} is blank')
        a, b, c, d = bounds
        # The prone body is matched horizontally. Other poses keep the body height.
        target = (c-a)/part.width if n==19 else (d-b)/part.height
        fit = min(maximum, target, (cw-8)/part.width, (feet-4)/part.height)
        scales.append(fit)
        part = part.resize((max(1,round(part.width*fit)),max(1,round(part.height*fit))),
                           Image.Resampling.LANCZOS)
        cell = Image.new('RGBA',(cw,ch))
        cell.alpha_composite(part,((cw-part.width)//2,feet-part.height))
        atlas.paste(cell,(x,y))
    return atlas, max(scales)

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
    parser.add_argument('--hd-meta',type=Path)
    parser.add_argument('--source-grid',nargs=2,type=int,metavar=('COLS','ROWS'))
    args = parser.parse_args()
    if args.hd_meta and not args.hd:
        parser.error('--hd-meta requires --hd')
    if bool(args.previous) != bool(args.frames):
        parser.error('--previous and --frames must be used together')
    if args.frames and (len(set(args.frames)) != len(args.frames) or any(n<0 or n>=NFRAMES for n in args.frames)):
        parser.error('Expected distinct zero-based frames from 0 through 19')
    if args.source_grid and (not args.frames or min(args.source_grid) < 1 or np.prod(args.source_grid) != len(args.frames)):
        parser.error('The source grid must contain exactly the selected frames')
    frames = read_frames(args.source,*(args.source_grid or (5,4)))

    def build(path, cw, ch, cols, feet, body, maximum):
        if args.source_grid:
            return patch_atlas(path,frames,args.frames,cw,ch,cols,feet,maximum)
        draft, scale = atlas(frames,cw,ch,cols,feet,body,maximum)
        return (preserve_other_cells(draft,path,cols,cw,ch,args.frames) if args.frames else draft), scale

    base, _ = build(args.previous,args.width,args.height,NFRAMES,args.feet,args.body,float('inf'))
    hd = None
    if args.hd:
        width,height,cols = args.hd
        path = args.previous.with_stem(args.previous.stem+'_hd') if args.previous else None
        hd_feet = round(args.feet*height/args.height)
        hd, hd_scale = build(path,width,height,cols,hd_feet,round(args.body*height/args.height),HD_UPSCALE_MAX)
    outputs = [(args.output,base)]
    if hd is not None:
        outputs.append((args.output.with_stem(args.output.stem+'_hd'),hd))
    # Validate and encode the whole pair before the workflow can see either.
    for target,_ in outputs:
        if target.exists():
            raise FileExistsError(target)
    for target,image in outputs:
        image.save(target.with_suffix('.pending.png'))
    if args.hd_meta:
        hd_bytes = outputs[-1][0].with_suffix('.pending.png').read_bytes()
        source = args.source.read_bytes()
        if args.frames:
            sources = {'grid': args.source.name, 'previousHD': hashlib.sha256(path.read_bytes()).hexdigest()}
        else:
            sources = {'grid': args.source.name}
        metadata = dict(bytes=len(hd_bytes), cell=[width,height], cols=cols, feet=hd_feet,
                        scale={'grid':round(hd_scale,5)}, sha256=hashlib.sha256(hd_bytes).hexdigest(),
                        sources=sources, sourceSha256=hashlib.sha256(source).hexdigest())
        args.hd_meta.write_text(json.dumps(metadata,indent=2)+'\n',encoding='utf8')
    for target,_ in outputs:
        target.with_suffix('.pending.png').rename(target)

if __name__ == '__main__':
    main()
