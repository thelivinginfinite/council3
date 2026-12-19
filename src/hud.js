import {icon as i, portrait, mood} from './art.js'
import {SKILLS, GEAR, TOWERS, WAVE_COUNT, PATH, PADS, CORE, BATH, SHOP} from './game.js'

const $=s=>document.getElementById(s)
const pad=n=>('0'+n).slice(-2)
function button(id,label,content,tip=''){
  return `<button id="${id}" aria-label="${label}" data-tip="${tip||label}">${content}</button>`
}
function set(id,value){
  if($(id).textContent!==String(value))$(id).textContent=value
}
const rows=[['fear','Fear','Nearby goblins and damage raise fear. At 70% attack speed drops by 20%.'],
  ['wet','Wetness','Bladder accidents start at 40% fear in battle. Visit the bathroom to change.'],
  ['soil','Soiling','Bowel accidents start at 70% fear in battle. Nearby allies lose morale.']]
const coords={x:-23,z:-17,w:52,h:33}
const mapX=x=>(x-coords.x)*400/coords.w
const mapY=z=>(z-coords.z)*240/coords.h
const toMap=(x,z)=>[mapX(x),mapY(z)]

function mapArt(){
  const canvas=document.createElement('canvas')
  canvas.width=400;canvas.height=240
  const c=canvas.getContext('2d')
  c.fillStyle='#142e36'
  c.fillRect(0,0,400,240)
  c.fillStyle='#316158'
  c.beginPath()
  c.roundRect(33,32,327,179,52)
  c.fill()
  for(let j=0;j<1750;j++){
    const x=Math.random()*400,y=Math.random()*240
    const edge=x<47||x>335||y<36||y>197
    c.fillStyle=['#284d49','#233c3e','#427063','#608454'][Math.floor(Math.random()*4)]+(edge?'a0':'55')
    c.beginPath()
    c.arc(x,y,3+Math.random()*(edge?12:6),0,Math.PI*2)
    c.fill()
  }
  c.fillStyle='#359fb4'
  c.fillRect(mapX(7.85),0,26,240)
  c.lineJoin='round';c.lineCap='round'
  for(const [w,color] of [[38,'#0e313399'],[25,'#b1ac7a'],[12,'#d8c796']]){
    c.beginPath()
    for(const p of PATH)c.lineTo(...toMap(p.x,p.z))
    c.lineWidth=w
    c.strokeStyle=color;c.stroke()
  }
  c.fillStyle='#796e58'
  c.fillRect(mapX(7),mapY(-6.2),38,31)
  c.fillStyle='#a3cbda'
  c.fillRect(mapX(-22),mapY(-2),39,84)
  return canvas
}

export class Hud{
  constructor(game,field){
    this.game=game
    this.field=field
    this.mapArt=mapArt()
    this.tags=new Map()
    $('hud').innerHTML=`
      <div id="shade"></div><div id="labels"></div>
      <section class="top" aria-label="City and wave">
        <div id="city" class="metal" data-tip="Defend the city • Core health carries across all ten waves.">
          <div class="crest">${i('gem')}</div>
          <div class="cityInfo"><strong>Aetherhold</strong>
            <div class="bar cityHP"><div id="coreBar"></div><span id="coreHp"></span></div>
          </div>
        </div>
        <div id="wave" class="metal">
          <div class="waveTitle"><span>Wave</span><b id="waveNo">01</b><em>/</em><span>10</span></div>
          <div id="pips">${Array.from({length:10},(_,n)=>'<i id="pip'+n+'"></i>').join('')}</div>
          <div id="phase"></div>
        </div>
        <div id="controls">
          <div id="money" class="metal" data-tip="Gold • Earned from kills and completed waves. Select a gold + to build.">${i('coin')} <b id="gold"></b></div>
          <div id="tools" class="metal">
            ${button('speed','Change game speed','1×','Game speed • 1× / 2× / 3×')}
            ${button('pause','Pause',i('pause'),'Pause • Space')}
            ${button('sound','Mute',i('sound'))}
            ${button('help','Field guide',i('help'),'Field guide • H')}
          </div>
        </div>
      </section>
      <nav id="squad" aria-label="Commanders">
        ${game.heroes.map((u,j)=>button('hero'+j,u.name,`<div class="face"><canvas id="face${j}" width="200" height="200"></canvas></div><b class="key">${j+1}</b><div class="bar"><div id="hp${j}"></div></div><em id="alert${j}"></em>`,u.name)).join('')}
      </nav>
      <section id="commander" aria-label="Commander status">
        <div class="metal status">
          <div class="titleRow"><strong id="heroName"></strong><span id="mood"></span></div>
          <div class="bar heroHP"><div id="life"></div><span id="heroHp"></span></div>
          ${rows.map(([key,name,tip])=>`<div class="meter ${key}" data-tip="${tip}">${i(key)}<span>${name}</span><div class="bar"><div id="${key}Bar"></div></div><b id="${key}"></b></div>`).join('')}
        </div>
        <button id="portrait" aria-label="Inspect commander" data-tip="Inspect commander • Condition, gear and supplies">
          <canvas width="256" height="512" id="doll"></canvas>
        </button>
        <div id="task"></div>
      </section>
      <section id="actions" class="metal" aria-label="Orders">
        <div class="skills">
        ${['Q','W','E'].map((key,j)=>button('spell'+j,key,'<div class="spell"></div><div class="cd"></div><kbd>'+key+'</kbd>')).join('')}
        </div><div class="divider"></div>
        <div class="care">
          ${button('bath','Bathroom',i('bath')+'<kbd>B</kbd>','Bathroom • Walk here to clean up and equip a fresh change.')}
          ${button('shop','Pharmacy',i('shop')+'<kbd>P</kbd>','Pharmacy • Walk here to refill all supplies for free.')}
        </div>
      </section>
      <aside id="radar">
        <button id="start">${i('swords')}<span>Start Wave</span></button>
        <div id="inWave" hidden>${i('skull')}<span id="enemies"></span></div>
        <div id="mapFrame" class="metal"><canvas id="map" width="400" height="240" aria-label="Minimap"></canvas></div>
        <div id="zooms" class="metal">
          ${button('zoomIn','Zoom in',i('plus'))}
          ${button('zoomOut','Zoom out',i('minus'))}
          ${button('reset','Reset view',i('focus'),'Reset camera • Home')}
        </div>
      </aside>
      <div id="toast" role="status"></div>
      <div id="towerMenu" class="metal pop" hidden></div>
      <div id="veil" hidden><div id="modal" role="dialog" aria-modal="true" class="metal"></div></div>
      <div id="tooltip" hidden></div>`
    $('hud').addEventListener('pointerover',e=>{
      const el=e.target.closest('[data-tip]')
      if(!el||e.pointerType==='touch')return
      const tip=$('tooltip')
      const lines=el.dataset.tip.split(' • ')
      tip.replaceChildren()
      const title=document.createElement('strong')
      title.textContent=lines.shift()
      tip.append(title,lines.join('  '))
      tip.hidden=false
      const r=el.getBoundingClientRect()
      tip.style.top=(r.top>tip.offsetHeight+18?r.top-tip.offsetHeight-10:r.bottom+10)+'px'
      tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,Math.max(8,r.left+r.width/2-tip.offsetWidth*.5))+'px'
    })
    $('hud').addEventListener('pointerout',e=>{if(e.target.closest('[data-tip]'))$('tooltip').hidden=true})
    $('hud').addEventListener('pointerdown',()=>$('tooltip').hidden=true)
  }
  mapPoint(e){
    const r=$('map').getBoundingClientRect()
    return {x:coords.x+(e.clientX-r.left)*coords.w/r.width,z:coords.z+(e.clientY-r.top)*coords.h/r.height}
  }
  radar(){
    const c=$('map').getContext('2d'),f=this.field
    c.drawImage(this.mapArt,0,0)
    function dot(p,r,color){
      c.beginPath();c.arc(...toMap(p.x,p.z),r,0,Math.PI*2)
      c.fillStyle=color;c.fill();c.strokeStyle='#08182b';c.lineWidth=2;c.stroke()
    }
    PADS.forEach((p,n)=>dot(p,7,this.game.towers[n]?'#ca8bff':'#ffc86d'))
    dot(CORE,11,'#55ffff');dot(BATH,7,'#76cfff');dot(SHOP,7,'#7cffaa')
    dot(PATH[0],12,'#ff5541')
    for(const u of this.game.enemies)dot(u,5,'#fa4633')
    for(const u of this.game.allies)if(!u.dead)dot(u,u.id<3?7:4,u.id<3?'#fff1c0':'#71daff')
    c.lineWidth=2.5;c.strokeStyle='#ffe3aabe'
    c.beginPath()
    for(const [x,y] of [[0,0],[0,f.h],[f.w,f.h],[f.w,0]]){
      const p=f.unproject(x,y)
      c.lineTo(...toMap(p.x,p.z))
    }
    c.closePath();c.stroke()
  }
  toast(msg){
    set('toast',msg)
    $('toast').classList.add('show')
    clearTimeout(this.timer)
    this.timer=setTimeout(()=>$('toast').classList.remove('show'),2250)
  }
  labels(selected){
    const {game,field}=this
    const units=[...game.heroes,...game.guards,...game.enemies]
    for(const [u,el] of this.tags)if(!units.includes(u)){
      el.remove()
      this.tags.delete(u)
    }
    for(const u of units){
      if(!this.tags.has(u)){
        const div=document.createElement('div')
        div.className='tag '+(u.id<3?'heroTag':u.bounty?'enemyTag':'guardTag')
        div.innerHTML='<div class="bar"><div></div></div><span></span>'
        $('labels').append(div)
        this.tags.set(u,div)
      }
      const el=this.tags.get(u), hero=u.id<3
      const p=field.project(u.x,hero?3.12:u.kind==='boss'?4.4:u.kind==='brute'?3:u.bounty?2:2.35,u.z)
      el.hidden=u.dead||p.x<0||p.x>innerWidth||p.y<0||p.y>innerHeight
      if(el.hidden)continue
      el.style.transform='translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px) translate(-50%,-100%)'
      el.classList.toggle('selected',u===selected)
      el.firstChild.firstChild.style.width=100*u.hp/u.maxHp+'%'
      const mark=u.cleaning||u.action==='toBath'?'bath':u.action==='toShop'||u.action==='shop'?'shop':u.shield?'gem':u.morale<100?'morale':u.fear>=70?'fear':''
      if(el.dataset.mark!==mark){
        el.lastChild.innerHTML=mark?i(mark):''
        el.dataset.mark=mark
      }
    }
  }
  update(h){
    const g=this.game, active=g.phase==='wave'
    set('waveNo',pad(g.wave));set('phase',active?'In battle':g.ended?g.phase:'Preparation')
    set('coreHp',g.hp+' / '+g.maxHp)
    $('coreBar').style.width=g.hp/g.maxHp*100+'%'
    set('gold',g.gold)
    for(let j=0;j<WAVE_COUNT;j++)$('pip'+j).className=j<g.wave-1?'done':j===g.wave-1?'now':''
    $('start').hidden=active
    $('inWave').hidden=!active
    if(active)set('enemies',g.remaining+' / '+g.total+' enemies')
    for(const u of g.heroes){
      const j=u.id
      portrait($('face'+j),u,true)
      $('hero'+j).classList.toggle('current',u===h)
      $('hp'+j).style.width=100*u.hp/u.maxHp+'%'
      $('hero'+j).dataset.tip=u.name+' • '+u.role+' · '+mood(u)+' · '+Math.ceil(u.hp)+' HP'
      set('alert'+j,u.dead?Math.ceil(u.respawn):u.cleaning?'…':u.fear>=70?'!':'')
    }
    set('heroName',h.name)
    set('mood',mood(h));$('mood').className=h.fear>=40||h.dead?'alarm':h.wet+h.soil>0?'warn':''
    set('heroHp',Math.ceil(h.hp)+' / '+h.maxHp)
    $('life').style.width=100*h.hp/h.maxHp+'%'
    const activity={bath:'Choose equipment',shop:'Restocking',toShop:'Going to pharmacy',toBath:'Going to bathroom',dead:'Returns in '+Math.ceil(h.respawn)+'s'}
    set('task',activity[h.action]||(h.morale<100?'Morale −'+(100-h.morale)+'%':h.shield?'Shielded':h.haste?'Hastened':''))
    for(const [k] of rows){
      set(k,Math.round(h[k])+'%')
      $(k+'Bar').style.width=h[k]+'%'
    }
    portrait($('doll'),h)
    SKILLS[h.kind].forEach(({name,desc,cd},j)=>{
      const b=$('spell'+j)
      const range=SKILLS[h.kind][j].range
      b.dataset.tip=name+' • '+desc+(range?'  Range '+range+'.':'')+'  '+cd+'s cooldown.'
      b.setAttribute('aria-label',name)
      b.firstChild.style.backgroundPosition=(j*50)+'% '+(h.id*50)+'%'
      const delay=h.cd[j]
      b.classList.toggle('cool',delay>0)
      b.children[1].textContent=delay>0?Math.ceil(delay):''
      b.children[1].style.setProperty('--angle',(1-delay/cd)*360+'deg')
    })
    this.radar()
    this.labels(h)
  }
}
export { $, button, i }
