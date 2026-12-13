"""Bake directional duel effects. Rows 0–7 are swishes, 8–15 hits, 16–23 front grabs."""
import math
from pathlib import Path
from PIL import Image, ImageDraw

WIDTH, HEIGHT, CELS = 72, 64, 7
KITS = ('sword','axe','spear','dagger','bow','sling','magic','whip')
PALETTES = {
    'sword': ('#314858','#698d9a','#b6e5ea','#fff4d9'),
    'axe': ('#56352f','#ac6643','#f2af63','#fff0ba'),
    'spear': ('#3c4b52','#6c9b99','#b7e1c8','#fff4cf'),
    'dagger': ('#443650','#826995','#c7add9','#f5ecff'),
    'bow': ('#4c4e4c','#8c9a83','#d7deae','#fff4d1'),
    'sling': ('#4d4140','#97795a','#dbba84','#ffe8ba'),
    'magic': ('#654a38','#b98344','#f4c76f','#fff1b6'),
    'whip': ('#504059','#9a7187','#efbda4','#fff3d2'),
}
def ribbon(draw, path, widths, color):
    left, right = [], []
    for i, (x,y) in enumerate(path):
        prev, after = path[max(0,i-1)], path[min(len(path)-1,i+1)]
        dx,dy=after[0]-prev[0],after[1]-prev[1]
        length=math.hypot(dx,dy) or 1
        half=widths[i]*.5
        left.append((round(x-dy/length*half),round(y+dx/length*half)))
        right.append((round(x+dy/length*half),round(y-dx/length*half)))
    draw.polygon(left+right[::-1],fill=color)

def stroke(draw, points, width, colors, start=0, end=1):
    if end<=start: return
    a,b,c=points
    path=[]
    widths=[]
    for i in range(25):
        k=i/24
        t=start+(end-start)*k
        x=(1-t)**2*a[0]+2*(1-t)*t*b[0]+t*t*c[0]
        y=(1-t)**2*a[1]+2*(1-t)*t*b[1]+t*t*c[1]
        path.append((x,y))
        widths.append(max(.25,width*math.sin(k*math.pi)**.68))
    ribbon(draw,path,widths,colors[0])
    ribbon(draw,[(x,y-1) for x,y in path],[v*.58 for v in widths],colors[1])

def paint(kit,mode,frame):
    cell=Image.new('RGBA',(WIDTH,HEIGHT))
    d=ImageDraw.Draw(cell)
    shade,edge,light,white=PALETTES[kit]
    if mode==0: light,white=edge,light
    t=frame/(CELS-1)
    head=min(1,.74+t*.80)
    tail=max(0,(t-.16)*1.05)
    scale=(.72,1,1.4)[mode]
    width=(1.6,2.75,3.8)[mode]*(1-t*.5)
    def arc(a,b,c,w=1,delay=0):
        stroke(d,[a,b,c],width*w,(edge,light),min(.94,tail+delay),head)
    if kit=='sword':
        arc((4,49),(17,7),(58,31),1.2)
        if mode==2: arc((16,39),(29,11),(55,24),.34,.19)
    elif kit=='axe':
        arc((9,8),(52,2),(49,39),1.75)
        arc((13,9),(53,10),(48,35),.58,.1)
    elif kit=='spear':
        if mode==2:
            # The etched spear arc is already on the actor. Only kicked-up grit touches the recipient.
            arc((41,37),(43,32),(48,29),.6)
            arc((51,37),(53,33),(53,30),.42)
        else:
            arc((1,35),(23,33),(65,31),1.1)
            if mode: arc((12,39),(30,36),(53,34),.4)
    elif kit=='dagger':
        arc((17,47),(27,32),(58,20),.84)
        if mode==2: arc((25,18),(39,33),(53,44),.62,.13)
    elif kit=='bow':
        arc((23 if mode else 4,32),(35,32),(55,32),.68)
        if mode: arc((35,26),(44,33),(39,39),.56)
    elif kit=='sling':
        if mode:
            arc((33,38),(39,38),(47,32),.62)
            arc((38,24),(44,26),(48,32),.52)
        else: arc((14,39),(28,32),(47,32),.60)
        x=round(43+head*4)
        d.polygon([(x-3,30),(x,28),(x+3,30),(x+2,34),(x-2,35)],fill=edge)
    elif kit=='magic':
        for i in range(2 if mode==2 else 1):
            rx=(6+t*18)*scale*(1-i*.35)
            ry=rx*.8
            box=(round(47-rx),round(32-ry),round(47+rx),round(32+ry))
            start=round(19+90*t+i*110)
            for turn in (0,180):
                d.arc(box,start+turn,start+turn+round(144-70*t),fill=light,width=2 if frame<4 else 1)
    else:
        if not mode: arc((9,38),(16,19),(28,29),.44)
        arc((25,29),(36,43),(47,31),.54)
        arc((45,33),(51,27),(59,23),.52)
        if mode: arc((47,30),(51,25),(49,21),.39)
    if mode:
        # Lead with the core. The silhouette breaks up into detached fragments by the last cel.
        if frame<3:
            length=(4,6,3)[frame]*(1.12 if mode==2 else 1)
            d.polygon([(round(47-length),32),(46,31),(47,round(32-length*.72)),(48,31),(round(47+length),32),(48,33),(47,round(32+length*.62)),(46,33)],fill=white)
        scatter={'axe':(-68,-31,8,38,67),'magic':(-128,-54,35,112),'sling':(-105,-55,-16,29,62),'whip':(-70,0,75)}.get(kit,(-62,-22,28))
        for i,deg in enumerate(scatter):
            a=math.radians(deg)
            dist=(5+(i%3)*2+t*(7+i%3*4))*scale
            x,y=47+math.cos(a)*dist,32+math.sin(a)*dist
            size=max(1,round((1-t)*(2 if mode==2 else 1)))
            d.polygon([(round(x-size),round(y)),(round(x),round(y-size)),(round(x+size+1),round(y)),(round(x),round(y+1))],fill=light if frame<4 else edge)
    if frame>=5:
        # Let only separated points of the tail survive the last exposure.
        pix=cell.load()
        for y in range(HEIGHT):
            for x in range(WIDTH):
                if pix[x,y][3] and (x+2*y)% (5 if frame==5 else 3)==0: pix[x,y]=(0,0,0,0)
    return cell

if __name__=='__main__':
    sheet=Image.new('RGBA',(WIDTH*CELS,HEIGHT*len(KITS)*3))
    for mode in range(3):
        for row,kit in enumerate(KITS):
            for frame in range(CELS):
                sheet.paste(paint(kit,mode,frame),(frame*WIDTH,(len(KITS)*mode+row)*HEIGHT))
    target=Path(__file__).resolve().parents[2]/'public/realm/duel/weapon-impact.png'
    sheet.save(target,optimize=True)
