"""Check the painted face scale and rear light on Sori's standing and walking sprites."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps
import argparse,json,sys

def inspect(tile):
    alpha=tile.getchannel('A').point(lambda a: 255 if a>=128 else 0)
    if not alpha.getbbox():
        raise ValueError('empty standing figure')
    tile=tile.crop(alpha.getbbox())
    tile=tile.resize((round(tile.width*137/tile.height),137),Image.Resampling.LANCZOS)
    mask=tile.getchannel('A').point(lambda a:255 if a>=128 else 0)
    # Include the outer three native pixels of dark hair, sleeves and trousers.
    # Warm skin on her face and hands falls outside the sampled regions.
    inner=ImageOps.expand(mask,border=3).filter(ImageFilter.MinFilter(7)).crop((3,3,tile.width+3,140))
    count=warm=0
    face=[]
    for y in range(137):
        for x in range(tile.width):
            if not mask.getpixel((x,y)):continue
            r,g,b,a=tile.getpixel((x,y))
            if y<36 and x>tile.width*.32 and a>160 and r>150 and r-g>12 and g-b>9:
                face.append(y)
            if x>=tile.width*.55 or inner.getpixel((x,y)) or not (y<19 or 34<y<65 or 80<y<113): continue
            count+=1
            if r-g>24 and g-b>17 and r>95 and g<140:warm+=1
    # A robust visible-face extent avoids one stray outline pixel or the neck.
    edge_share=100*warm/max(count,1)
    face_extent=sorted(face)[int(.90*(len(face)-1))] if face else 0
    fails=[]
    if edge_share>8:fails.append('warm back outline')
    if not 27<=face_extent<=33:fails.append('visible face scale')
    return {'warmPixels':warm,'edgePixels':count,'warmPercent':round(edge_share,2),'faceExtentAt137':face_extent,'issues':fails}

def check(realm):
    sources=[('anim-px/gen-sori.png',208,160,20),('anim-px/gen-sori_hd.png',416,320,9),('anim2/gen-sori.png',280,160,20)]
    fails=[];results=[]
    for name,w,h,cols in sources:
        f=Path(realm)/name
        with Image.open(f) as raw:
            sheet=raw.convert('RGBA')
        if sheet.size!=(w*cols,h*((20+cols-1)//cols)):
            raise ValueError(f'unexpected Sori layout {name} {sheet.size}')
        for i in range(12):
            left,top=i%cols*w,i//cols*h
            row=inspect(sheet.crop((left,top,left+w,top+h)))
            results.append(dict(source=name,cel=i,**row))
            for issue in row['issues']:
                fails.append({'id':f'{name}#{i}:{issue}','msg':f"{name} {i}: {issue} ({row['warmPercent']}%, {row['faceExtentAt137']}px)"})
    return {'pass':sum(not row['issues'] for row in results),'checked':len(results),'results':results,'fails':fails}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--realm',type=Path,default=Path(__file__).resolve().parents[2]/'public/realm')
    p.add_argument('--json',action='store_true');p.add_argument('--single',type=Path)
    args=p.parse_args()
    if args.single:
        report=inspect(Image.open(args.single).convert('RGBA'))
        print(json.dumps(report));sys.exit(bool(report['issues']))
    report=check(args.realm);print(json.dumps(report if args.json else {'pass':report['pass'],'checked':report['checked'],'fails':report['fails']},ensure_ascii=True))
    sys.exit(bool(report['fails']))

