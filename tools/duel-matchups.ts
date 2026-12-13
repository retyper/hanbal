/** Local PvE balance probe. Run with node --experimental-strip-types tools/duel-matchups.ts.
 * Swapping weapons keeps the actual opponent AI, human input rules and campaign difficulty.
 */
import { makeRng } from '../src/core/rng.ts'
import { createArena, stepArena } from '../src/duel/arena.ts'
import { duelRepresentatives } from '../src/duel/representative-roster.ts'
import { representativeGrab } from '../src/duel/representative-motion.ts'

const scenarios=['normal-pressure','normal-react','keep-distance','enter-and-circle','close-player-first','close-cpu-first'] as const
type Scenario=typeof scenarios[number]
type Hero=typeof duelRepresentatives[number]
const seeds=32
const tier=Number(process.argv[2]??1)
if(!Number.isInteger(tier)||tier<0||tier>6)throw Error('Expected a duel tier from 0 to 6')
function matchup(me:Hero, foe:Hero, scenario:Scenario, seed:number) {
  const s=createArena({seed,tier,muMe:5,muFoe:5,weapons:{me:me.kit,foe:foe.kit}},
    undefined,{me:representativeGrab(me.sprite),foe:representativeGrab(foe.sprite)})
  if(scenario.startsWith('close-')){
    s.me.x=46
    s.foe.x=54
    if(scenario==='close-player-first')s.nextAttack=2
  }
  const rng=makeRng(seed+193)
  let retreatTicks=0,lateralTicks=0,foeWindups=0,foeInterruptions=0,foeReleases=0,foeContacts=0
  const misses={range:0,behind:0,side:0,suppressed:0}
  let seen=-1,guardAt=-1,simultaneous=0,first='',cleanOpponentHits=0,recoveryRefunds=0
  while(!s.over){
    const dx=s.foe.x-s.me.x,dy=s.foe.y-s.me.y
    const inRange=Math.hypot(dx,dy)<=s.reach.me-.5
    const wait=scenario==='close-cpu-first'&&s.t<6
    if(scenario==='normal-react' && s.foe.action==='attack' && s.foe.since!==seen){
      seen=s.foe.since
      guardAt=rng.next()<.6 ? s.t+9+Math.floor(rng.next()*10) : -1
    }
    const guard=s.t===guardAt
    const grab=s.counter?.kind==='opening' && s.counter.owner==='me' && s.t-s.counter.since===8
    const recovery = [s.me,s.foe].map(f=>f.action==='attack' && f.hitAt<=s.t ? f.readyAt : 0)
    let x=inRange?0:dx, y=inRange?0:dy
    let attack=!wait&&!guard&&inRange
    const distance=Math.hypot(dx,dy)
    const inWindup=s.foe.action==='attack' && s.t-s.foe.since>=7 && s.t<s.foe.hitAt
    if(scenario==='keep-distance' && distance<s.reach.me-5 && !inWindup){
      x=-dx; y=-dy; attack=false
      if((s.me.x<6 && x<0)||(s.me.x>94 && x>0)){x=0;y=s.me.y<26?1:-1}
      if((s.me.y<5 && y<0)||(s.me.y>47 && y>0)){y=0;x=s.me.x<50?1:-1}
    } else if((scenario==='enter-and-circle'||scenario==='keep-distance') && inWindup && distance<s.reach.foe+3){
      // Move across the direction the opponent committed to, including when crossing the centre line.
      const side=s.foe.faceX>0 ? (s.me.y<26?1:-1) : (s.me.y<26?-1:1)
      const offset=(s.me.y-s.foe.y)*s.foe.faceX-(s.me.x-s.foe.x)*s.foe.faceY
      const direction=Math.abs(offset)>.01 ? Math.sign(offset) : side
      x=-s.foe.faceY*direction; y=s.foe.faceX*direction; attack=false
    }
    const oldX=s.me.x,oldY=s.me.y
    // Count windups visible at a tick boundary, and distinguish cancellation from a released miss.
    const pending=s.foe.action==='attack' && s.foe.hitAt>s.t ? s.foe.hitAt : -1
    const counterActive=!!s.counter
    const events=stepArena(s,{x,y,guard,attack:s.counter?grab:attack})
    if(s.foe.action==='attack' && s.foe.since===s.t)foeWindups++
    if(!counterActive && pending>s.t && s.foe.hitAt!==pending)foeInterruptions++
    if(!counterActive && pending===s.t){
      foeReleases++
      if(events.some(e=>e.target==='me' && ['hit','block','parry'].includes(e.contact)))foeContacts++
      else {
        const ax=s.me.x-s.foe.x,ay=s.me.y-s.foe.y
        if(s.foe.action!=='attack')misses.suppressed++
        else if(Math.hypot(ax,ay)>s.reach.foe)misses.range++
        else if(ax*s.foe.faceX+ay*s.foe.faceY<0)misses.behind++
        else misses.side++
      }
    }
    const movedX=s.me.x-oldX,movedY=s.me.y-oldY
    if(s.me.walking && movedX*dx+movedY*dy<-.01)retreatTicks++
    if(s.me.walking && Math.abs(movedX*dy-movedY*dx)>distance*.12)lateralTicks++
    for (const [index,f] of [s.me,s.foe].entries()){
      if (f.action==='hit' && f.readyAt<recovery[index]!) recoveryRefunds++
    }
    if(!first){
      const a=s.me.action==='attack',b=s.foe.action==='attack'
      if(a||b)first=a&&b?'both':a?'me':'foe'
    }
    if(events.filter(e=>e.contact==='hit').length===2)simultaneous++
    if(events.some(e=>e.target==='me'&&e.contact==='hit'))cleanOpponentHits++
  }
  return {misses,foeWindups,foeInterruptions,foeReleases,foeContacts,retreatTicks,lateralTicks,result:s.over,ticks:s.t,first,simultaneous,cleanOpponentHits,recoveryRefunds}
}

const rows=[]
for(const scenario of scenarios)for(const me of duelRepresentatives)for(const foe of duelRepresentatives){
  const row={scenario,me:me.kit,foe:foe.kit,wins:0,losses:0,draws:0,withoutCpuHit:0,
    misses:{range:0,behind:0,side:0,suppressed:0},foeWindups:0,foeInterruptions:0,foeReleases:0,foeContacts:0,retreatTicks:0,lateralTicks:0,first:{me:0,foe:0,both:0},trades:0,ticks:0,recoveryRefunds:0}
  for(let seed=1;seed<=seeds;seed++){
    const m=matchup(me,foe,scenario,seed)
    if(m.result==='win'||m.result==='ko')row.wins++
    else if(m.result==='draw')row.draws++
    else row.losses++
    if(!m.cleanOpponentHits)row.withoutCpuHit++
    if(m.first==='me'||m.first==='foe'||m.first==='both')row.first[m.first]++
    row.recoveryRefunds+=m.recoveryRefunds
    for(const reason of ['range','behind','side','suppressed'] as const)row.misses[reason]+=m.misses[reason]
    row.foeWindups+=m.foeWindups
    row.foeInterruptions+=m.foeInterruptions
    row.foeReleases+=m.foeReleases
    row.foeContacts+=m.foeContacts
    row.retreatTicks+=m.retreatTicks
    row.lateralTicks+=m.lateralTicks
    row.trades+=m.simultaneous
    row.ticks+=m.ticks
  }
  rows.push(row)
}
console.log(JSON.stringify({seeds,tier,mu:5,rows}))
