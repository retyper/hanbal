"""Bake the measured weapon rigs, or retarget one representative to another hero.

py tools/sprite-kit/weapon-rig.py
py tools/sprite-kit/weapon-rig.py --check
py tools/sprite-kit/weapon-rig.py --from jumong --target hwalmi --out D:/에셋창고/tmp/활미-무예.json

Input points are hand-marked in each source cel, before its atlas flip or registration.
Runtime frame indices keep repeated cels at different positions separate. A missing
landmark frame stays absent. No contour estimator supplies invisible limbs.
"""
import argparse
import hashlib
import json
import math
import subprocess
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
REALM = HERE.parents[1] / 'public/realm'
JOINTS = ('head', 'neck', 'hip', 'rightShoulder', 'rightElbow', 'rightHand',
          'leftShoulder', 'leftElbow', 'leftHand', 'rightKnee', 'rightFoot', 'leftKnee', 'leftFoot')


def anatomical_name(name):
    # The old editor spelled the fixed right-side slots "near" and left-side slots "far".
    # Convert legacy occlusion labels after the artisan has assigned the two full chains.
    return name.replace('near', 'right', 1).replace('far', 'left', 1)


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def tables():
    return {name: read(HERE / ('weapon-' + name + '-poses.json'))
            for name in ['basic', 'skill', 'body', 'reaction']}

def lookup(sheets, sprite, action, frame):
    source, index = frame['source'], str(frame['id'])
    if action == 'skill':
        poses = sheets['skill'].get(sprite, {})
    elif action == 'guard':
        return sheets['basic'][sprite]['guard']
    elif action in ('basicA', 'basicB') and source.startswith('raid/basic-'):
        return sheets['basic'][sprite][index]
    elif action in ('idle', 'walk', 'basicA', 'basicB'):
        motion = 'walk' if action == 'walk' else 'idle'
        poses = sheets.get('body', {}).get(sprite, {}).get(motion, {})
    else:
        poses = sheets.get('reaction', {}).get(sprite, {}).get(action, {})
    return poses.get(source + ':' + index, poses.get(index))

@lru_cache(maxsize=24)
def alpha(source):
    from PIL import Image
    with Image.open(REALM/source) as image:
        return image.convert('RGBA').getchannel('A')

@lru_cache(maxsize=None)
def ink(source, crop):
    x,y,w,h=crop
    pixels=alpha(source)
    if min(x,y)<0 or x+w>pixels.width or y+h>pixels.height:
        raise ValueError(f'{source}: crop {crop} outside {pixels.size}')
    extent=pixels.crop((x,y,x+w,y+h)).getbbox()
    if extent is None:
        raise ValueError(f'{source}: empty cel {crop}')
    return extent

def actor_bounds(actor):
    # Use painted texels. Transparent atlas padding has no effect on the camera.
    boxes=[]
    for frames in actor['actions'].values():
        for f in frames:
            x,y,w,h=f['rect']
            _,_,sw,sh=f['crop']
            l,t,r,b=ink(f['source'],tuple(f['crop']))
            if f['flip']:
                l,r=sw-r,sw-l
            for x,y in f.get('positions',[(x,y)]):
                boxes.append((x+l*w/sw,y+t*h/sh,x+r*w/sw,y+b*h/sh))
    return [math.floor(min(b[i] for b in boxes)) if i<2 else math.ceil(max(b[i] for b in boxes))
            for i in range(4)]

def registered(source, frame, kind):
    left, top, width, height = frame['rect']
    sw, sh = source.get('sourceCell', frame['crop'][2:])
    if not all(math.isfinite(n) for n in (left, top, width, height)) or min(width, height, sw, sh) <= 0:
        raise ValueError('invalid frame geometry')
    def project(p):
        x, y = p
        if not (0 <= x < sw and 0 <= y < sh):
            raise ValueError(f"point {p} outside {frame['source']}:{frame['id']} cell {sw}x{sh}")
        # Annotation coordinates are pixel centers, not the outside edge of a pixel.
        u, v = (x + .5)/sw, (y + .5)/sh
        return [round(left + (1-u if frame['flip'] else u)*width, 2), round(top+v*height, 2)]
    if len(source['j']) != len(JOINTS):
        raise ValueError('every pose needs thirteen named landmarks')
    obscured = [anatomical_name(name) for name in source.get('occluded', [])]
    if any(j not in JOINTS and j != 'weapon' for j in obscured):
        raise ValueError('unknown obscured landmark: ' + str(obscured))
    pose = {'kind':kind, 'joints':dict(zip(JOINTS, map(project,source['j']))),
            'weapon':list(map(project,source['w'])), 'occluded':obscured}
    for layer in ('frontArm', 'frontLeg'):
        side = source.get(layer, 'right')
        if side not in ('right', 'left'):
            raise ValueError('unknown anatomical side: '+str(side))
        pose[layer] = side
    if 'soles' in source:
        pose['soles'] = {}
        for side, ends in source['soles'].items():
            if side not in ('left','right') or len(ends)!=2:
                raise ValueError('a sole needs an anatomical side, heel and toe')
            pose['soles'][side] = list(map(project, ends))
    if 'headShape' in source:
        cx, cy, jx, jy, breadth = source['headShape']
        if not math.isfinite(breadth) or breadth <= 0:
            raise ValueError('invalid head breadth')
        # Scale the width perpendicular to the crown-to-chin axis.
        dx,dy = jx-cx,jy-cy
        length = math.hypot(dx,dy)
        if length == 0:
            raise ValueError('coincident crown and chin')
        scale = math.hypot(dy/length*width/sw, dx/length*height/sh)
        pose['headShape'] = {'crown':project((cx,cy)), 'chin':project((jx,jy)),
                             'width':round(breadth*scale,2)}
    if 'support' in source:
        if set(source['support']) != {'head','shoulder','hip'} or 'headShape' not in pose:
            raise ValueError('resting support needs a measured head, shoulder and hip')
        pose['support'] = {key:project(point) for key,point in source['support'].items()}
    for key in ('trunkOutline','headOutline'):
        if key in source:
            if len(source[key])<3:
                raise ValueError('a resting body outline needs at least three vertices')
            pose[key]=list(map(project,source[key]))
    return pose


def rig_for_actor(actor, sheets, body_px):
    result = {}
    for action, frames in actor['actions'].items():
        result[action] = {}
        for i, frame in enumerate(frames):
            source = lookup(sheets, actor['sprite'], action, frame)
            if source is None:
                raise ValueError(f"missing traced pose {actor['sprite']} {action}[{i}]: {frame['source']} cel {frame['id']}")
            result[action][str(i)] = {**registered(source,frame,actor['kit']), 'bodyPx':body_px}
    return result

def retarget(template, ratio, mirrored):
    # The same similarity transform is applied to the body, planted foot and weapon.
    # It preserves the two-handed grip, bent-limb angles and the return path.
    def transform(p):
        return [round(p[0]*ratio*(-1 if mirrored else 1), 2), round(p[1]*ratio, 2)]
    result = {**template, 'bodyPx':round(template['bodyPx']*ratio,2),
              'joints':{k:transform(p) for k,p in template['joints'].items()},
              'weapon':[transform(p) for p in template['weapon']]}
    if 'headShape' in template:
        head=template['headShape']
        result['headShape']={'crown':transform(head['crown']), 'chin':transform(head['chin']),
                             'width':round(head['width']*ratio,2)}
    if 'soles' in template:
        result['soles']={side:list(map(transform, ends)) for side,ends in template['soles'].items()}
    if 'support' in template:
        result['support']={key:transform(point) for key,point in template['support'].items()}
    for key in ('trunkOutline','headOutline'):
        if key in template:
            result[key]=list(map(transform, template[key]))
    return result


def sheet_for(action, filename, frames):
    # Use the gallery's actual model, including layer order and grounded head geometry.
    from PIL import Image, ImageDraw
    poses=[frame['pose'] for frame in frames]
    command=['node', '--experimental-strip-types', str(HERE/'mannequin-shapes.ts')]
    response=subprocess.run(command,input=json.dumps(poses),capture_output=True,text=True)
    if response.returncode:
        raise ValueError('could not render mannequin sheet: '+response.stderr)
    artwork=json.loads(response.stdout)
    points=[p for shapes in artwork for shape in shapes for p in shape['points']]
    padding=10
    left=min(0,math.floor(min(p[0] for p in points)))-padding
    top=min(0,math.floor(min(p[1] for p in points)))-padding
    right=max(0,math.ceil(max(p[0] for p in points)))+padding
    bottom=max(0,math.ceil(max(p[1] for p in points)))+padding
    width,height=right-left,bottom-top
    im=Image.new('RGBA',(width*len(frames),height))
    draw=ImageDraw.Draw(im)
    for i,shapes in enumerate(artwork):
        for shape in shapes:
            path=[(round(i*width+x-left),round(y-top)) for x,y in shape['points']]
            if 'stroke' in shape:
                draw.line(path,fill=shape['color'],width=max(1,round(shape['stroke'])),joint='curve')
            else:
                draw.polygon(path,fill=shape['color'])
    im.save(filename)
    return {'file':filename.name,'action':action,'cell':[width,height],
            'origin':[-left,-top],'ticks':[f['ticks'] for f in frames]}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--from', dest='source')
    parser.add_argument('--target', help='target sprite id in anim-px/manifest.json')
    parser.add_argument('--mirror', action='store_true')
    parser.add_argument('--out', type=Path)
    parser.add_argument('--sheet', choices=['idle','walk','basicA','basicB','guard','hit','skill','fall'], help='write a transparent PNG strip beside a retargeted JSON')
    parser.add_argument('--check', action='store_true')
    opts = parser.parse_args()
    if (opts.sheet and (not opts.target or opts.check)) or bool(opts.source) != bool(opts.target) or (opts.source and not opts.out) or (opts.mirror and not opts.source):
        parser.error('retargeting requires --from, --target and an explicit --out')
    if opts.out and opts.out.suffix.lower() != '.json':
        parser.error('--out must name a JSON file')
    if opts.source and opts.out.resolve() in [(REALM/'omake/rigs.json').resolve(), (REALM/'omake/motions.json').resolve()]:
        parser.error('use a separate output path for a retargeted hero')
    motions=read(REALM/'omake/motions.json')
    source = tables()
    inputs = read(REALM/'anim-px/manifest.json')
    if opts.source:
        actor = next((a for a in motions['actors'] if a['sprite']==opts.source), None)
        if actor is None or 'gen-'+opts.target not in inputs:
            parser.error('unknown source or target hero')
        src_height, target_height = [inputs['gen-'+s]['bodyPx'] for s in [actor['sprite'], opts.target]]
        rig = rig_for_actor(actor, source, src_height)
        actions={}
        for action, frames in actor['actions'].items():
            actions[action] = [{'ticks':f['ticks'], 'contact':f.get('contact', False),
                                'pose':retarget(rig[action][str(i)],target_height/src_height,opts.mirror)}
                               for i,f in enumerate(frames)]
        result={'source':opts.source,'target':opts.target,'sourceBodyPx':src_height,
                'targetBodyPx':target_height,'hz':motions['hz'],'actions':actions}
        if actor.get('review'):
            result['sourceReview']=actor['review']
        if opts.sheet:
            result['sheet']=sheet_for(opts.sheet,opts.out.with_suffix('.png'),actions[opts.sheet])
    else:
        result={'version':2,'actors':{a['sprite']:rig_for_actor(a,source,inputs['gen-'+a['sprite']]['bodyPx']) for a in motions['actors']}}
        artwork = motions['actors'] + motions.get('additionalActors', [])
        for actor in motions.get('additionalActors', []):
            sprite = actor['sprite']
            traced = {}
            if 'guard' in source['basic'].get(sprite, {}):
                traced['guard'] = actor['actions']['guard']
            for action in source['reaction'].get(sprite, {}):
                if action in actor['actions']:
                    traced[action] = actor['actions'][action]
            if traced:
                partial = {**actor, 'actions':traced}
                result['actors'][sprite] = rig_for_actor(partial, source, inputs['gen-'+sprite]['bodyPx'])
        result['actorBounds']={a['sprite']:actor_bounds(a) for a in artwork}
        textures=sorted({f['source'] for a in artwork for action,frames in a['actions'].items()
                         if action in result['actors'].get(a['sprite'], {}) for f in frames})
        result['textures']={t:hashlib.sha256((REALM/t).read_bytes()).hexdigest() for t in textures}
    path=opts.out or (REALM/'omake/rigs.json')
    payload=(json.dumps(result,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n').encode('utf8')
    if opts.check:
        if not path.exists() or path.read_bytes()!=payload:
            raise SystemExit('stale rig: '+str(path))
    else:
        path.write_bytes(payload)
    print(path,len(payload),'bytes')
if __name__=='__main__':
    main()
