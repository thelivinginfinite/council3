import { $, i } from './hud.js'
import { GEAR,TOWERS, PADS } from './game.js'
import { portrait,mood } from './art.js'

const close='<button class="close" aria-label="Close" data-do="close">'+i('close')+'</button>'
const price=value=>'<b class="price">'+i('coin')+value+'</b>'
const layout=(title,body)=>close+'<h2>'+title+'</h2>'+body
export function towerCard(g,field,n){
  const t=g.towers[n],menu=$('towerMenu')
  const choices=Object.entries(TOWERS).map(([type,t])=>
    `<button class="option ${type}" data-do="build" data-type="${type}">
       ${i('tower')}<div><strong>${t.name}</strong><span>${t.desc}</span></div>${price(t.cost)}
    </button>`).join('')
  menu.innerHTML=t?layout(TOWERS[t.type].name+' • Lv. '+t.level,`
    <p>${TOWERS[t.type].desc}</p>
    <div class="stats"><span>${t.damage} damage</span> <span>${t.range.toFixed(1)} range</span><span>${t.interval}s delay</span></div>
    ${t.cost?`<button class="option" data-do="upgrade">Upgrade to level ${t.level+1}${price(t.cost)}</button>`:'<p>Maximum level reached</p>'}
    <button class="option" data-do="sell">Sell tower ${price(t.refund)}</button>`):layout('Build tower',choices)
  menu.hidden=false
  field.range(PADS[n],t?.range||TOWERS.bolt.range)
  positionTowerCard(field,n)
}
export function positionTowerCard(field,n){
  const menu=$('towerMenu')
  const p=field.project(PADS[n].x,.5,PADS[n].z)
  const w=menu.offsetWidth,h=menu.offsetHeight
  const x=p.x>innerWidth/2?p.x-w-56:p.x+56
  menu.style.left=Math.min(innerWidth-w-10,Math.max(10,x))+'px'
  menu.style.top=Math.max(10,Math.min(innerHeight-h-12,p.y-h*.5))+'px'
}
const cuts=[
  'M3 6Q12 8 21 6L20 10Q15 11 14 18H10Q9 11 4 10Z',
  'M3 5L12 6L21 5L22 17L14 19L12 15L10 19L2 17Z M4 8Q12 10 20 8',
  'M3 4L12 6L21 4L22 13L17 14L15 20H9L7 14L2 13Z M3 7L8 8L7 11L3 10 M21 7L16 8L17 11L21 10'
]
const name=j=>j===2?'Heavy-duty incontinence briefs':GEAR[j].name
export function inspection(h,choice,changing,preview=false){
  const action=changing?'Clean & equip':'Visit bathroom'
  const selected=changing?choice:h.gear
  $('modal').innerHTML=close+`
  <div class="inspector">
   <div class="paper">
     <canvas id="fullDoll" width="512" height="1024"></canvas>
     <footer>${h.name}<small>${preview?'Fresh change preview':h.role+' &nbsp; · &nbsp; '+mood(h)}</small></footer>
   </div>
   <div class="loadout">
     <div class="kicker">${changing?'Bathroom':'Commander record'}</div>
     <h2>${changing?'Change equipment':'Condition & supplies'}</h2>
     <div class="stats">
       <span class="fear">${i('fear')} ${Math.round(h.fear)}%</span>
       <span class="wet">${i('wet')} ${Math.round(h.wet)}%</span>
       <span class="soil">${i('soil')} ${Math.round(h.soil)}%</span>
       <span>${i('morale')} ${h.morale}% morale</span>
     </div>
     <p>${changing?'Choose a fresh change to restore health and clear fear, wetness and soiling.':'Visits take the commander out of combat. The pharmacy refills all three supplies for free.'}</p>
     ${GEAR.map((gear,j)=>`<button class="option gear ${selected===j?'chosen':''}" ${changing?'data-do="choose"':'disabled'} data-num="${j}">
       <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="${cuts[j]}"/></svg>
       <div><b>${name(j)}${h.gear===j?' ✓':''}</b><span>${gear.desc}</span></div>
       <b class="${h.stock[j]?'count':'empty'}">${h.stock[j]} / ${gear.capacity}</b></button>`).join('')}
     <div class="choices">
       <button class="primary" data-do="${changing?'equip':'goBath'}" ${h.dead||changing&&!h.stock[choice]?'disabled':''}>${i('bath')} ${action}</button>
       <button class="secondary" data-do="goShop" ${h.dead?'disabled':''}>${i('shop')} Restock</button>
     </div>
   </div>
  </div>`
  portrait($('fullDoll'),preview?{...h,action:'idle',fear:0,wet:0,soil:0,hp:h.maxHp}:h,false,selected)
}
export function guide(){
  $('modal').innerHTML=layout('Field guide',`
    <div class="guide">
      <h3>Defend Aetherhold</h3>
      <p>Keep the crystal standing through ten waves. Build on the gold + sites and select an existing tower to upgrade or sell. The fifth and tenth waves bring a goblin warlord.</p>
      <h3>Lead the defense</h3>
      <p>Pick a portrait or press 1, 2 or 3. Click terrain to move. Each commander attacks on her own. Trigger skills with Q, W and E. Hover a skill for its range and effect.</p>
      <h3>Manage fear</h3>
      <p>At 40% fear, bladder accidents begin. At 70%, bowel accidents start and attacks slow. Wet or soiled commanders cut nearby allies’ damage by up to 40%. A gold flag marks affected allies.</p>
      <p>Send a commander to the bathroom (B) to change or the pharmacy (P) to restock. Guards take care of themselves. Select the large portrait to inspect supplies.</p>
      <h3>Explore</h3>
      <p>Drag the field or use the arrow keys to pan. Scroll to zoom. Use A and D to orbit, F to follow the commander, and Home to reset. Space pauses the game.</p>
    </div><button class="primary wide" data-do="close">Return to battle</button>`)
}
export function pauseCard(){
  $('modal').innerHTML=layout('Paused',`
    <div class="pauseChoices">
      <button class="primary" data-do="close">${i('play')} Resume</button>
      <button class="secondary" data-do="guide">${i('help')} Field guide</button>
      <button class="secondary" data-do="confirm">${i('repeat')} Restart</button>
    </div>`)
}
export function confirmRestart(){
  $('modal').innerHTML=layout('Restart defense?',`<p>This ends the current defense and returns to wave one.</p>
   <div class="choices"><button class="secondary" data-do="close">Cancel</button>
   <button class="primary" data-do="restart">Restart</button></div>`)
}
export function endCard(g){
  $('modal').innerHTML=`<div class="end">
    <div class="kicker">Wave ${g.wave} of 10</div>
    <h2>${g.phase==='victory'?'Aetherhold stands':'The crystal fell'}</h2>
    <p>${g.kills} goblins defeated &nbsp; · &nbsp; ${g.hp} core health</p>
    <button class="primary wide" data-do="restart">${i('repeat')} Play again</button></div>`
}
