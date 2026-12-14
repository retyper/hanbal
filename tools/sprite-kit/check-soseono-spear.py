"""Compare the visible spear in Soseono's travel poses with Haesol's game art."""
from pathlib import Path
import json
from math import atan2, degrees, dist
from statistics import median
import sys
from PIL import Image

PROJECT = Path(__file__).resolve().parents[2]
REALM = PROJECT / 'public' / 'realm'

def visible_ends(cell):
    # Both ends leave the body. Ignore crown, boots and low cape folds.
    mask = cell.getchannel('A').point(lambda a: 255 if a >= 150 else 0)
    top, end = round(mask.height * .26), round(mask.height * .81)
    strip = mask.crop((0, top, mask.width, end))
    box = strip.getbbox()
    if not box:
        raise ValueError('empty spear region')
    def endpoint(columns):
        points = [(x, y+top) for x in columns for y in range(strip.height) if strip.getpixel((x, y))]
        return (median(x for x,y in points), median(y for x,y in points))
    tip = endpoint(range(box[2]-2,box[2]))
    density = max(1, mask.height // 160)
    tx, ty = tip
    slopes = []
    for x in range(max(0,int(tx)-32*density), int(tx)-6*density):
        ys = [y for y in range(top,end) if mask.getpixel((x,y))]
        if ys and max(ys)-min(ys) <= 7*density:
            slopes.append((median(ys)-ty)/(tx-x))
    if not slopes:
        raise ValueError('could not trace exposed spearhead')
    slope = median(slopes)
    # Scan back along the inked shaft. A flowing skirt can extend farther left several rows below it.
    last = int(tx)
    for x in range(int(tx), box[0]-1, -1):
        cy = round(ty + (tx-x)*slope)
        radius = max(density, round(1.5*density))
        ys = range(max(top,cy-radius),min(end,cy+radius+1))
        if any(mask.getpixel((x,y)) for y in ys):
            last = x
        elif last-x > 2*density:
            break
    return (last, ty + (tx-last)*slope), tip

def check(realm):
    reference = json.loads((REALM/'omake/rigs.json').read_text('utf8'))['actors']['haesol']
    passed, failures = 0, []
    for key,body in [('soseono',133),('aw1-soseono',138)]:
        for density in ((1,) if key=='soseono' else (1,2)):  # 비각성은 12-14 새 그림부터 2배 띠가 없다
            name = 'anim-px/gen-'+key+('_hd' if density==2 else '')+'.png'
            sheet=Image.open(realm/name).convert('RGBA')
            cols,rows = (7,3) if density==2 else (20,1)
            w,h=sheet.width//cols,sheet.height//rows
            for n in range(12):
                x,y=n%cols*w,n//cols*h
                cell=sheet.crop((x,y,x+w,y+h))
                a,b=visible_ends(cell)
                length=dist(a,b)/(density*body)
                rise=degrees(atan2(a[1]-b[1], b[0]-a[0]))
                rig=reference['idle']['0'] if n<4 else reference['walk'][str(n-4)]
                start,tip=rig['weapon'][0],rig['weapon'][-1]
                target=dist(start,tip)/rig['bodyPx']
                angle=degrees(atan2(start[1]-tip[1],tip[0]-start[0]))
                # Allow differences in her hands, the metal point and the moving hem.
                if abs(length-target)>.15 or abs(rise-angle)>18:
                    failures.append({'id':f'{name}#{n}','msg':f'{name} #{n}: visible spear {length:.2f} body heights at {rise:.0f} degrees; Haesol {target:.2f} at {angle:.0f}'})
                else:
                    passed+=1
    return {'pass':passed,'fails':failures}

if __name__=='__main__':
    result=check(Path(sys.argv[1]) if len(sys.argv)>1 else REALM)
    print(json.dumps(result))
    sys.exit(bool(result['fails']))

