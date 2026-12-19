import './game.css'
import { preload,icon } from './art.js'
import { Hud,$ } from './hud.js'
import { Field } from './field.js'
import { Game,PADS,TOWERS,SKILLS } from './game.js'
import { Sound } from './sound.js'
import { Traces } from './traces.js'
import { Combat } from './combat.js'
import * as menu from './menus.js'

async function run(){
  const loading=preload()
  const canvas=$('field')
  const field=new Field(canvas)
  let game=new Game()
  const hud=new Hud(game,field), sound=new Sound()
  const traces=new Traces(field.scene), combat=new Combat(field.scene)
  let hero=game.heroes[0],speed=1,dialog='',site=-1,choice=0,follow=false
  const keys=new Set(), pointers=new Map()
  await loading

  function closeSite(){
    site=-1
    $('towerMenu').hidden=true
    field.range(null)
  }
  function openSite(index){
    follow=false
    site=index
    menu.towerCard(game,field,site)
  }
  function pick(index){
    closeSite()
    const h=game.heroes[index]
    const p=field.project(h.x,1.5,h.z)
    if(hero===h||follow||p.x<40||p.x>innerWidth-85||p.y<75||p.y>innerHeight-110)field.focus(h)
    hero=h
    if(hero.action==='bath')show('change')
    hud.update(hero)
  }
  function show(which){
    closeSite()
    keys.clear()
    dialog=which
    $('tooltip').hidden=true
    $('toast').classList.remove('show')
    $('veil').hidden=!dialog
    sound.pause(!!dialog&&dialog!=='end')
    if(which==='inspect'||which==='change'){
      choice=hero.gear
      if(which==='change'&&!hero.stock[choice])choice=Math.max(0,hero.stock.findIndex(x=>x>0))
      menu.inspection(hero,choice,which==='change')
    }
    if(which==='pause')menu.pauseCard()
    if(which==='confirm')menu.confirmRestart()
    if(which==='guide')menu.guide()
    if(which==='end')menu.endCard(game)
  }
  function dismiss(){
    if(dialog==='end')return
    if(dialog==='change')game.depart(hero)
    show('')
  }
  function restart(){
    game=new Game()
    hud.game=game
    hero=game.heroes[0]
    follow=false
    field.reset()
    combat.clear()
    traces.clear()
    sound.event({type:'clear'})
    show('')
  }
  function visit(type){
    closeSite()
    if(type==='bath'&&hero.action==='bath')return show('change')
    if(game.visit(hero,type))hud.toast(hero.name+' → '+(type==='bath'?'Bathroom':'Pharmacy'))
    else hud.toast(hero.dead?'Commander is recovering':'Already at the pharmacy')
  }
  function cast(j){
    closeSite()
    if(j!==1&&game.phase!=='wave')return hud.toast('Start a wave to attack')
    if(!game.cast(hero,j)){
      hud.toast(hero.cd[j]?SKILLS[hero.kind][j].name+' ready in '+Math.ceil(hero.cd[j])+'s':hero.dead||hero.cleaning||hero.action.startsWith('to')?'Commander unavailable':'No enemy in range')
    }
  }
  function act(action,target){
    switch(action){
      case 'close':dismiss();break
      case 'guide':show('guide');break
      case 'confirm':show('confirm');break
      case 'restart':restart();break
      case 'choose':
        choice=Number(target.dataset.num)
        menu.inspection(hero,choice,true,true)
        break
      case 'equip':
        if(game.equip(hero,choice))show('')
        break
      case 'goBath':show('');visit('bath');break
      case 'goShop':show('');visit('shop');break
      case 'build':
      case 'upgrade':
      case 'sell':
        if(game[action](site,target.dataset.type))closeSite()
        else hud.toast('Not enough gold')
        break
    }
  }
  const actions={
    speed(){
      speed=speed%3+1
      $('speed').textContent=speed+'×'
    },
    pause:()=>show('pause'),
    sound(){
      sound.mute(!sound.muted)
      $('sound').innerHTML=icon(sound.muted?'mute':'sound')
      $('sound').dataset.tip=sound.muted?'Sound on':'Mute'
      $('sound').setAttribute('aria-label',$('sound').dataset.tip)
    },
    help:()=>show('guide'),
    start(){closeSite();game.startWave()},
    bath:()=>visit('bath'),
    shop:()=>visit('shop'),
    portrait:()=>show(hero.action==='bath'?'change':'inspect'),
    zoomIn:()=>field.zoom(-210),
    zoomOut:()=>field.zoom(210),
    reset(){follow=false;field.reset()}
  }
  for(let j=0;j<3;j++){
    actions['hero'+j]=()=>pick(j)
    actions['spell'+j]=()=>cast(j)
    $('spell'+j).onpointerenter=e=>{
      if(e.pointerType!=='touch'&&site<0&&!dialog){
        const skill=SKILLS[hero.kind][j]
        field.range(hero,skill.range||skill.radius)
      }
    }
    $('spell'+j).onpointerleave=()=>{if(site<0)field.range(null)}
  }

  document.addEventListener('pointerdown',()=>sound.unlock())
  $('hud').addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b){
      if(e.target===$('veil'))dismiss()
      return
    }
    b.blur()
    sound.click()
    if(b.dataset.do)act(b.dataset.do,b)
    else if(!dialog)actions[b.id]?.()
  })
  $('towerMenu').addEventListener('pointerover',e=>{
    const type=e.target.closest('[data-type]')?.dataset.type
    if(site>=0&&type)field.range(PADS[site],TOWERS[type].range)
  })
  function mapPan(e){
    follow=false
    closeSite()
    const {x,z}=hud.mapPoint(e)
    field.focus({x:Math.max(-17,Math.min(22,x)),z:Math.max(-12,Math.min(11,z))})
  }
  $('map').onpointerdown=e=>{
    $('map').setPointerCapture(e.pointerId)
    mapPan(e)
  }
  $('map').onpointermove=e=>{if(e.buttons===1)mapPan(e)}

  function order(e){
    const {type,index,location:p}=field.pick(e.clientX,e.clientY,game)
    if(site!==-1&&type!=='pad')return closeSite()
    closeSite()
    if(type==='hero'&&!e.button)return pick(index)
    if(type==='pad'&&!e.button)return openSite(index)
    if(type==='bath'||type==='shop')return visit(type)
    if(type==='core')return hud.toast('Aetherhold  ·  '+game.hp+' / '+game.maxHp+' HP')
    if(!game.move(hero,p.x,p.z))hud.toast(hero.dead?'Commander is recovering':'Choose open ground')
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,drag:false})
  }
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId)
    const x=e.clientX,y=e.clientY
    if(!p){
      const hit=field.pick(x,y,game)
      canvas.style.cursor=hit.type==='ground'?'crosshair':'pointer'
      return
    }
    if(pointers.size===2){
      const other=[...pointers.values()].find(v=>v!==p)
      const old=Math.hypot(p.x-other.x,p.y-other.y), current=Math.hypot(x-other.x,y-other.y)
      field.zoom((old-current)*2.4,(other.x+x)/2,(other.y+y)/2)
      other.drag=p.drag=true
    }else if(p.drag||Math.hypot(p.x-x,p.y-y)>5){
      p.drag=true
      follow=false
      closeSite()
      if(e.buttons===2)field.goal.yaw+=(p.x-x)*.006
      else field.pan(p.x-x,p.y-y)
      canvas.style.cursor='grabbing'
    }else return
    p.x=x;p.y=y
  }
  canvas.onpointerup=e=>{
    const p=pointers.get(e.pointerId)
    if(p&&!p.drag&&!dialog)order(e)
    pointers.delete(e.pointerId)
    canvas.style.cursor='crosshair'
  }
  canvas.onpointercancel=e=>pointers.delete(e.pointerId)
  canvas.onwheel=e=>{
    e.preventDefault()
    field.zoom(e.deltaY*(e.deltaMode===1?30:1),e.clientX,e.clientY)
  }
  const commands={'1':'hero0','2':'hero1','3':'hero2',q:'spell0',w:'spell1',e:'spell2',b:'bath',p:'shop',h:'help',home:'reset',' ':'pause','+':'zoomIn','-':'zoomOut'}
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    sound.unlock()
    const key=e.key.toLowerCase()
    if(key===' '||key.startsWith('arrow'))e.preventDefault()
    if(e.repeat)return
    if(dialog){
      if(key==='escape'||key===' ')dismiss()
      return
    }
    if(key==='escape')return site>=0?closeSite():show('pause')
    if(key==='enter'&&e.target.tagName!=='BUTTON')return actions.start()
    if(key==='f'){
      follow=!follow
      hud.toast(follow?'Following '+hero.name:'Free camera')
      return
    }
    keys.add(key)
    if(commands[key])actions[commands[key]]()
  })
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur',()=>{keys.clear();pointers.clear()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&game.phase==='wave'&&!dialog)show('pause')
  })
  function moveCamera(dt){
    const x=Number(keys.has('arrowright'))-Number(keys.has('arrowleft'))
    const y=Number(keys.has('arrowdown'))-Number(keys.has('arrowup'))
    if(x||y){
      follow=false
      field.pan(x*dt*600,y*dt*600)
    }
    if(follow)field.focus(hero)
    field.goal.yaw+=dt*1.6*(Number(keys.has('a'))-Number(keys.has('d')))
    if(site>=0)menu.positionTowerCard(field,site)
  }

  const queue=[]
  function events(){
    for(const e of game.events){
      combat.event(e)
      traces.event(e)
      sound.event(e)
      switch(e.type){
        case 'clear':hud.toast('Wave '+e.wave+' cleared   ·   +'+e.amount+' gold');break
        case 'breach':hud.toast('Crystal hit   ·   −'+e.amount+' HP');break
        case 'bath':if(e.unit.id<3)queue.push(e.unit);break
        case 'shop':if(e.unit.id<3)hud.toast(e.unit.name+' restocked all supplies');break
        case 'clean':if(e.unit.id<3)hud.toast(e.unit.name+' is returning to battle');break
        case 'death':if(e.unit.id<3)hud.toast(e.unit.name+' fell   ·   Returns in 11s');break
        case 'victory':case 'defeat':show('end');break
      }
    }
    game.events.length=0
    if(!dialog&&queue.length){
      const u=queue.shift()
      if(u.action==='bath'&&game.heroes.includes(u)){
        hero=u
        show('change')
      }
    }
  }
  let last=performance.now(),dirty=true
  window.addEventListener('resize',()=>{field.resize();dirty=true})
  function frame(now){
    const real=Math.min(.18,Math.max(.001,(now-last)/1000))
    last=now
    if(!dialog||dirty){
      const dt=dialog?0:real*speed
      moveCamera(real)
      game.update(dt)
      events()
      combat.update(dt)
      traces.update(dt)
      field.draw(game,hero,real,dt)
      hud.update(hero)
      dirty=false
    }
    requestAnimationFrame(frame)
  }
  frame(last)
  $('loader').remove()
}
run().catch(e=>{
  console.error(e)
  $('loader').textContent='Could not load the battlefield. Check that WebGL 2 is enabled, then reload.'
})
