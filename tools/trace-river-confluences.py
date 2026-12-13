"""Keep Natural Earth upstream and downstream of six WorldCover confluences."""
import json
import re
import argparse
from pathlib import Path
import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt
from skimage.graph import route_through_array

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("layers", type=Path, help="Directory containing yeongnam-layers.npz and south-layers.npz from the campaign terrain bake")
parser.add_argument("--output", type=Path)
parser.add_argument("--report", type=Path)
args = parser.parse_args()
REG = Path(__file__).resolve().parents[1] / "src/realm/data/regions"
LAYERS = args.layers
PROJECTIONS = {
    'yeongnam': (127.4,130.3,34.55,36.55),
    'south': (124.8,130.3,34.55,38.3),
}
CONFIG = {
    'NAKDONG': ('yeongnam', {
        'WICHEON': (81,83,(128.31567,36.39575)),
        'GEUMHO': (108,110,(128.47002,35.83611)),
        'HWANG': (126,132,(128.36020,35.57460)),
        'NAM': (144,145,(128.43404,35.39231)),
        'MIRYANG': (167,171,(128.81245,35.38151)),
    }),
    'HAN': ('south', {
        'BUKHAN': (132,139,(127.31036,37.52989)),
    }),
}
LOWER_FROM = {
    'WICHEON':(128.329028,36.4055),
    'GEUMHO':(128.471,35.858),
    'HWANG':(128.337,35.571),
    'NAM':(128.430306,35.3898),
    'MIRYANG':(128.795,35.411389),
    'BUKHAN':(127.313,37.546),
}
NAMES = {
    'NAM':'남강', 'WICHEON':'위천', 'GEUMHO':'금호강',
    'HWANG':'황강', 'MIRYANG':'밀양강', 'BUKHAN':'북한강',
}

class Water:
    def __init__(self, board):
        self.left,self.right,self.bottom,self.top = PROJECTIONS[board]
        self.wet = np.load(LAYERS/f'{board}-layers.npz')['water'] >= .45
        self.h,self.w = self.wet.shape
        self.off,self.nearest = distance_transform_edt(~self.wet,return_indices=True)
        inside = distance_transform_edt(self.wet)
        self.cost = 1 + 10/(1+inside)**2 + 12*self.off

    def position(self, point):
        lon,lat = point
        x = round((lon-self.left)/(self.right-self.left)*self.w-.5)
        y = round((self.top-lat)/(self.top-self.bottom)*self.h-.5)
        return y,x

    def geo(self, pixel):
        y,x = pixel
        return (round(self.left+(x+.5)/self.w*(self.right-self.left),6),
                round(self.top-(y+.5)/self.h*(self.top-self.bottom),6))

    def snap(self, point):
        y,x = self.position(point)
        py,px = self.nearest[:,y,x]
        return (int(py),int(px)), float(self.off[y,x])

    def trace(self, a, b):
        ymin,xmin = (max(0,min(x,y)-22) for x,y in zip(a,b))
        ymax,xmax = (max(x,y)+23 for x,y in zip(a,b))
        window = self.cost[ymin:ymax,xmin:xmax]
        local=lambda p:(p[0]-ymin,p[1]-xmin)
        trace,_=route_through_array(window,local(a),local(b))
        trace=[(y+ymin,x+xmin) for y,x in trace]
        wet_count=sum(bool(self.wet[p]) for p in trace)
        r,c=np.array(trace).T
        simplified=cv2.approxPolyDP(np.int32(np.stack([c,r],axis=1)),.55,False).reshape(-1,2)
        return [self.geo((y,x)) for x,y in simplified],wet_count,len(trace)

def src(name):
    raw = (REG/'river-centerlines.ts').read_text(encoding='utf8')
    return [tuple(map(float,p)) for p in re.findall(r'\[(-?[\d.]+), (-?[\d.]+)\]',next(s for s in raw.split('export const ') if s.startswith(name+':')))]

def show(pt):
    return f'[{pt[0]:.6f}, {pt[1]:.6f}]'

report={}
script=[
    "// Modern confluences traced on the campaign's ESA WorldCover 2021 v200 water raster (CC BY 4.0).",
    "// Natural Earth remains the source for stretches outside these junctions.",
    "import { HAN, NAKDONG } from './river-centerlines.ts'",
    '',
    'type LL = readonly [number, number]',
    '',
]
body=[]
for main,(board,rules) in CONFIG.items():
    raster=Water(board)
    original=src(main)
    last=0
    body += [f'export const {main}_CONNECTED: readonly LL[] = [']
    for key,(start,end,ref) in rules.items():
        a,da=raster.snap(original[start])
        j,dj=raster.snap(ref)
        b,db=raster.snap(original[end])
        lead,hit1,count1=raster.trace(a,j)
        tail,hit2,count2=raster.trace(j,b)
        coverage=(hit1+hit2)/(count1+count2)
        declared = raster.geo(j)
        assert coverage>=.9, (key,coverage)
        assert dj <= 1.5, (key,dj)
        assert max(da,db) <= 12, (key,da,db)
        report[key]={
            'name':NAMES[key], 'raster':board,'junction':declared,
            'reference':ref,'originalSpan':[start,end], 'snapPixels':[da,dj,db],
            'rawWaterFraction':coverage, 'localMain':lead+tail[1:],
        }
        script += [f'const {key}_JUNCTION: LL = {show(declared)}']
        start_lower,delta_lower = raster.snap(LOWER_FROM[key])
        lower,hit_lower,count_lower=raster.trace(start_lower,j)
        assert delta_lower<=6, (key,delta_lower)
        report[key]['lower']=lower
        report[key]['lowerSnapPixels']=delta_lower
        report[key]['lowerWaterFraction']=hit_lower/count_lower
        # Wicheon's thin lower reach is partly missing in this board's raster.
        # Join the published Umul-gyo gauge directly to the shared water pixel.
        lower_reach=[LOWER_FROM[key]] if key=='WICHEON' else lower[:-1]
        lower_coords=[*map(show,lower_reach),key+'_JUNCTION']
        script += [f'export const {key}_LOWER: readonly LL[] = [']
        script += ['  '+', '.join(lower_coords[i:i+4])+',' for i in range(0,len(lower_coords),4)]
        script += [']','']
        coords=[*map(show,lead[:-1]),key+'_JUNCTION',*map(show,tail[1:])]
        body += [f'  ...{main}.slice({last}, {start}),']
        body += ['  '+', '.join(coords[i:i+4])+',' for i in range(0,len(coords),4)]
        last=end+1
    body += [f'  ...{main}.slice({last}),',']','']

if args.report:
    args.report.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
(args.output or REG/'river-confluences.ts').write_text('\n'.join(script+['']+body),encoding='utf8')
print(json.dumps({k:{m:v[m] for m in ('junction','originalSpan','snapPixels','rawWaterFraction','lowerSnapPixels','lowerWaterFraction')} for k,v in report.items()},ensure_ascii=False,indent=2))

