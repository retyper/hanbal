import { bindCodes } from '../input/binds.ts'
import {duelHero,duelHeroes} from './cast-roster.ts'
import './representative-select.css'

export function showRepresentativeSelect(params:URLSearchParams){
  const form=document.createElement('form')
  form.className='duel-selection'
  form.method='get'
  const heading=document.createElement('h1')
  heading.textContent='장수 겨루기'
  const header=document.createElement('header')
  const gallery=document.createElement('a')
  gallery.textContent='무예 감상실'
  header.append(heading,gallery)
  const sides=document.createElement('div')
  sides.className='duel-selection-sides'
  for(const [side,label,defaultHero] of [['me','내 장수','ara'],['foe','상대 장수','haebi']] as const){
    const card=document.createElement('label')
    const image=document.createElement('img')
    image.alt=''
    const title=document.createElement('span')
    title.textContent=label
    const select=document.createElement('select')
    select.name=side
    select.setAttribute('aria-label',label)
    for(const hero of duelHeroes)select.add(new Option(hero.name+' · '+hero.weapon,hero.sprite))
    select.value=duelHero(params.get(side)??'')?.sprite??defaultHero
    function portrait(){
      const hero=duelHero(select.value)!
      image.src='realm/bust-hd/'+hero.portrait+'.jpg'
      if (side==='me') gallery.href='omake.html?from=duel&sprite='+encodeURIComponent(hero.sprite)
    }
    portrait()
    select.addEventListener('change',portrait)
    card.append(image,title,select)
    sides.append(card)
  }
  const start=document.createElement('button')
  start.type='submit'
  start.textContent='겨루기 시작'
  for(const key of ['set','lang','seed','tier','muMe','muFoe']){
    const value=params.get(key)
    if(value===null)continue
    const field=document.createElement('input')
    field.type='hidden';field.name=key;field.value=value
    form.append(field)
  }
  form.append(header,sides,start)
  document.body.append(form)
  window.addEventListener('keydown', event => {
    if (!bindCodes('duel', 'attack').includes(event.code) && !bindCodes('duel', 'guard').includes(event.code) && event.code !== 'Enter') return
    if (event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
    if (CSS.supports('selector(select:open)') && form.querySelector('select:open')) return
    event.preventDefault()
    form.requestSubmit()
  })
}
