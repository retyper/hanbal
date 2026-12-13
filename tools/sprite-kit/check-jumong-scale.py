"""Measure the drawn height of Jumong in standing transitions at the real gallery scale."""
from pathlib import Path
import json, sys
from PIL import Image

def check(pub):
    pub=Path(pub)
    actors=json.loads((pub/'omake/motions.json').read_text('utf-8-sig'))['actors']
    actions=next(a for a in actors if a['sprite']=='jumong')['actions']
    def height(frame):
        x,y,w,h=frame['crop']
        with Image.open(pub/frame['source']) as im:
            alpha=im.convert('RGBA').getchannel('A').crop((x,y,x+w,y+h))
        mask=alpha.resize((round(frame['rect'][2]),round(frame['rect'][3])),Image.Resampling.NEAREST)
        box=mask.point(lambda p:255 if p>=144 else 0).getbbox()
        if not box: raise ValueError('empty '+frame['source'])
        return box[3]-box[1]
    values={'idle':height(actions['idle'][0])}
    for name in ('basicA','basicB','skill'):
        frames=actions[name]
        first,last=frames[0],next(f for f in reversed(frames) if f['source']==frames[0]['source'])
        values[name+'Start']=height(first)
        values[name+'End']=height(last)
    fails=[{'id':'jumong-scale-'+name,'msg':f'{name} {value}px, 대기 {values["idle"]}px'} for name,value in values.items() if abs(value-values['idle'])>6]
    return {'displayedPixels':values,'pass':len(values)-1-len(fails),'fails':fails}
if __name__=='__main__':
    result=check(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2]/'public/realm')
    print(json.dumps(result));sys.exit(bool(result['fails']))
