import * as T from 'three'
import { createActor } from './actors.js'
import { buildArchitecture } from './architecture.js'
import { buildValley } from './valley.js'
import { PADS } from './game.js'

const {clamp,lerp}=T.MathUtils
const up=new T.Vector3(0,1,0), ground=new T.Plane(up,0)
const direction=new T.Vector3(),point=new T.Vector3(),ray=new T.Raycaster()

function makeRing(rad,thickness,color,arc=Math.PI*2){
  const geo=new T.RingGeometry(rad-thickness,rad,96,1,0,arc)
  const mat=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false})
  const ring=new T.Mesh(geo,mat)
  ring.rotation.x=-Math.PI/2
  return ring
}
function selection(){
  const root=new T.Group()
  for(let i=0;i<6;i++){
    const r=makeRing(1.04,.044,0xffe394,Math.PI*.262)
    r.rotation.z=i*Math.PI/3
    root.add(r)
  }
  root.add(makeRing(.95,.02,0xffda72))
  const pool=makeRing(.94,.94,0xffce57)
  pool.material.opacity=.15
  root.add(pool)
  return root
}

export class Field {
  constructor(canvas){
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    const scene=this.scene=new T.Scene()
    scene.background=new T.Color(0x6397aa)
    scene.fog=new T.Fog(0x72a6ca,36,63)
    this.camera=new T.OrthographicCamera(-22,22,13,-13,.1,95)
    const sun=new T.DirectionalLight(0xffebc9,2.55)
    sun.position.set(-20,26,-12)
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-29,right:29,top:22,bottom:-22,near:1,far:72})
    sun.shadow.mapSize.set(2048,2048)
    sun.shadow.bias=-.00028
    sun.shadow.normalBias=.032
    const rim=new T.DirectionalLight(0xbbdfff,.94)
    rim.position.set(6,5,12)
    scene.add(new T.HemisphereLight(0xb8dbff,0xb2a0bc,1.22),sun,rim)
    this.valley=buildValley(scene)
    this.city=buildArchitecture(scene)
    this.marker=selection()
    this.rangeRing=makeRing(1,.005,0x7dfff5)
    this.rangeWash=makeRing(1,1,0x65fbef)
    this.rangeWash.material.opacity=.09
    scene.add(this.marker,this.rangeRing,this.rangeWash)
    this.rangeRing.visible=this.rangeWash.visible=false
    this.actors=new Map()
    this.goal={x:0,z:.55,zoom:1,yaw:0}
    this.view={...this.goal}
    this.resize()
  }
  resize(){
    this.w=innerWidth
    this.h=innerHeight
    this.renderer.setPixelRatio(Math.min(1.65,devicePixelRatio))
    this.renderer.setSize(this.w,this.h,false)
    this.positionCamera(0)
  }
  positionCamera(dt){
    const {view:v,goal:g,camera:c,w,h}=this
    const k=dt?1-Math.exp(-dt*12):1
    for(const a of Object.keys(v))v[a]=lerp(v[a],g[a],k)
    const baseWidth=clamp(25*w/h,44,52)
    const span=this.span=Math.min(55,Math.min(42*w/h,baseWidth)/v.zoom,44*w/h)
    const high=span*h/w
    Object.assign(c,{left:-span*.5,right:span*.5,top:high*.5,bottom:-high*.5})
    this.pitch=clamp(.84-.135*(v.zoom-1),.51,.93)
    // Keep the exploratory camera inside the scenic perimeter at wide angles.
    const limitX=Math.max(0,36-(Math.abs(Math.cos(v.yaw))*span+Math.abs(Math.sin(v.yaw))*high/Math.sin(this.pitch))*.5)
    const limitZ=Math.max(0,32-(Math.abs(Math.sin(v.yaw))*span+Math.abs(Math.cos(v.yaw))*high/Math.sin(this.pitch))*.5)
    v.x=clamp(v.x,-limitX,limitX)
    v.z=clamp(v.z,-limitZ,limitZ)
    if(Math.abs(g.x)>limitX)g.x=Math.sign(g.x)*limitX
    if(Math.abs(g.z)>limitZ)g.z=Math.sign(g.z)*limitZ
    const d=34*Math.cos(this.pitch)
    c.position.set(v.x+Math.sin(v.yaw)*d,34*Math.sin(this.pitch),v.z+Math.cos(v.yaw)*d)
    c.lookAt(v.x,0,v.z)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
  pan(dx,dy){
    const g=this.goal, c=Math.cos(g.yaw), s=Math.sin(g.yaw)
    const scale=this.span/this.w
    dy/=Math.sin(this.pitch)
    g.x=clamp(g.x+scale*(dx*c+dy*s),-17,22)
    g.z=clamp(g.z+scale*(dy*c-dx*s),-12,11)
  }
  zoom(delta,x=this.w/2,y=this.h/2){
    const g=this.goal, z=g.zoom
    g.zoom=clamp(z*Math.exp(-delta*.00125),.81,4.15)
    const f=(1-z/g.zoom)*this.view.zoom/z
    this.pan((x-this.w*.5)*f,(y-this.h*.5)*f)
  }
  focus({x,z},zoom=this.goal.zoom){ Object.assign(this.goal,{x,z,zoom}) }
  reset(){Object.assign(this.goal,{x:0,z:.55,zoom:1,yaw:0})}
  project(x,y,z){
    point.set(x,y,z).project(this.camera)
    return {x:(point.x+1)*this.w*.5,y:(1-point.y)*this.h*.5}
  }
  unproject(x,y){
    ray.setFromCamera(direction.set(x*2/this.w-1,1-y*2/this.h,0),this.camera)
    return ray.ray.intersectPlane(ground,new T.Vector3())
  }
  pick(x,y,game){
    const location=this.unproject(x,y)
    for(const u of game.heroes){
      const p=this.project(u.x,1.3,u.z)
      const r=Math.max(19,this.w/this.span*.94)
      if(Math.hypot(p.x-x,(p.y-y)*.76)<r)return {type:'hero',index:u.id,location}
    }
    for(const hit of this.city.hitTargets){
      const p=hit.object.position
      const radius=hit.type==='pad'?1.47:1.9
      if(Math.hypot(location.x-p.x,location.z-p.z)<radius)return {...hit,location}
      if(Math.hypot(location.x-p.x,location.z-p.z)>8)continue
      if(ray.intersectObject(hit.object,true).some(i=>i.object.isMesh&&i.object.visible))return {...hit,location}
    }
    return {type:'ground',location}
  }
  range(site,r){
    this.rangeSite=site
    for(const obj of [this.rangeRing,this.rangeWash]){
      obj.visible=!!site
      if(site){obj.position.set(site.x,.13,site.z);obj.scale.setScalar(r)}
    }
  }
  draw(game,selected,realDt,dt){
    this.positionCamera(realDt)
    const time=game.time
    this.valley.update(time)
    this.city.update(dt,time,game.towers)
    const units=[...game.allies,...game.enemies]
    for(const u of units){
      if(!this.actors.has(u)){
        const actor=createActor(u.kind)
        const shadow=makeRing(u.id<3?.85:.64,u.id<3?.85:.64,0x160a21)
        shadow.material.opacity=.28
        shadow.position.y=.055
        actor.root.add(shadow)
        actor.shadow=shadow
        this.actors.set(u,actor)
        this.scene.add(actor.root)
      }
    }
    for(const [u,a] of this.actors){
      if(!units.includes(u)){
        a.age=(a.age||0)+dt
        if(a.age>1||!u.dead||game.ended){
          a.dispose()
          a.shadow.geometry.dispose()
          a.shadow.material.dispose()
          this.scene.remove(a.root)
          this.actors.delete(u)
          continue
        }
      }
      a.root.position.set(u.x,(Math.abs(u.x-9.5)<2.6?.04:0)-(a.age>.55?(a.age-.55)*3:0),u.z)
      a.root.rotation.y=u.yaw
      a.update(dt,time,u)
    }
    this.marker.position.set(selected.x,.112,selected.z)
    this.marker.rotation.y=time*.47
    this.marker.visible=!selected.dead
    if(this.rangeSite)for(const ring of [this.rangeRing,this.rangeWash]){
      ring.position.set(this.rangeSite.x,.145,this.rangeSite.z)
    }
    this.renderer.render(this.scene,this.camera)
  }
}
