"""Split a freshly delivered transparent grid and record pixel checks before registration."""
import argparse, hashlib, json, os, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw


def replace_bytes(path, data):
    tmp = path.with_name(path.name+f'.{os.getpid()}.part')
    try:
        tmp.write_bytes(data)
        os.replace(tmp,path)
    finally:
        tmp.unlink(missing_ok=True)


def gutter_cuts(mask, count, axis):
    """Cut in the empty gutter nearest the grid line when cell rows are offset."""
    projection = mask.getprojection()[axis]
    length = len(projection)
    span = length / count
    cuts = [0]
    for index in range(1, count):
        expected = round(span * index)
        margin = round(span * .24)
        left = max(cuts[-1] + 1, expected - margin)
        right = min(length - 1, expected + margin)
        empty = [v for v in range(left, right + 1)
                 if projection[v] == 0 and projection[v - 1] == 0]
        cuts.append(min(empty, key=lambda v: abs(v - expected)) if empty else expected)
    return cuts + [length]


def stage(source, destination, columns, rows):
    destination.mkdir(parents=True,exist_ok=True)
    with Image.open(source) as original:
        sheet=original.convert('RGBA')
    w,h=sheet.size
    report={'source':str(source),'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'grid':[columns,rows],'cells':[],'errors':[]}
    signatures=set()
    backdrop=(36,41,52)
    panel=Image.new('RGB',(columns*170,rows*165),backdrop)
    foreground=sheet.getchannel('A').point(lambda a:255 if a>=95 else 0)
    row_cuts=gutter_cuts(foreground,rows,1)
    columns_by_row=[gutter_cuts(foreground.crop((0,top,w,bottom)),columns,0)
                    for top,bottom in zip(row_cuts,row_cuts[1:])]
    for index in range(columns*rows):
        x,y=index%columns,index//columns
        tile=(columns_by_row[y][x],row_cuts[y],columns_by_row[y][x+1],row_cuts[y+1])
        region=sheet.crop(tile)
        alpha=region.getchannel('A')
        mask=alpha.point(lambda a:255 if a>=95 else 0)
        bbox=mask.getbbox()
        if bbox is None:
            report['errors'].append(f'{index}: empty tile')
            continue
        opaque=sum(mask.histogram()[1:])/(region.width*region.height)
        if opaque>.91: report['errors'].append(f'{index}: missing transparency')
        # A clipped limb or weapon can share a handful of pixels with a neighboring tile.
        edge=sum(mask.crop(box).histogram()[255] for box in ((0,0,region.width,1),(0,0,1,region.height),(region.width-1,0,region.width,region.height),(0,region.height-1,region.width,region.height)))
        if edge>=3: report['errors'].append(f'{index}: {edge} inked pixels on tile boundaries')
        ink=region.crop(bbox)
        fingerprint=hashlib.sha256(ink.tobytes()).hexdigest()
        if fingerprint in signatures: report['errors'].append(f'{index}: repeated drawing')
        signatures.add(fingerprint)
        slot=destination/f'{index:02d}.png'
        temp=slot.with_suffix('.pending')
        ink.save(temp,format='PNG');os.replace(temp,slot)
        report['cells'].append({'index':index,'tile':tile,'box':bbox,'size':ink.size,'edgePixels':edge,'sha':fingerprint})
        shot=ink.copy();shot.thumbnail((162,152),Image.Resampling.LANCZOS)
        panel.paste(shot,(x*170+(170-shot.width)//2,(y+1)*165-7-shot.height),shot)
    panel.save(destination/'원본-실물.png')
    replace_bytes(destination/'입고.json',json.dumps(report,ensure_ascii=False,indent=2).encode('utf8'))
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path);parser.add_argument('destination',type=Path)
    parser.add_argument('columns',type=int);parser.add_argument('rows',type=int)
    args=parser.parse_args()
    if min(args.columns,args.rows)<1:parser.error('grid dimensions must be positive')
    report=stage(args.source,args.destination,args.columns,args.rows)
    print(json.dumps({'count':len(report['cells']),'errors':report['errors']}))
    sys.exit(bool(report['errors']))
