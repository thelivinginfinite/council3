import * as T from 'three'

// A shared pool of ground decals. The outer meniscus, expanding rings and
// highlights are computed at display resolution, including at close zoom.
const plane = new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
const fragmentShader=`
  varying vec2 v;
  uniform float age, seed, dirt, life, strength;
  void main(){
    vec2 p=v;
    float a=atan(p.y,p.x)+seed;
    float r=length(p);
    float shoreline=.75+.054*sin(3.*a)+.07*sin(5.*a+seed)+.044*cos(9.*a)+.025*sin(14.*a);
    float d=shoreline-r;
    float body=smoothstep(-.015,.016,d);
    float rim=(1.-smoothstep(.005,.032,abs(d)));
    float rings=sin(45.*r-14.*age+sin(4.*a)*.64);
    float ripple=rings*exp(-age*1.6);
    float glint=smoothstep(.955,.998,sin(p.y*34.+sin(p.x*8.)*1.5+.76*ripple+sin(age*1.5+p.x*4.)));
    vec3 water=mix(vec3(.215,.132,.009),vec3(.57,.38,.061),.4+.28*sin(a)+.22*ripple);
    water+=vec3(.47,.56,.67)*smoothstep(.22,.84,r)*(.5+.5*sin(a-seed));
    water+=vec3(1.,.95,.66)*(rim*.67+glint*(.12+.52*r*r)+max(0.,ripple)*.22);
    vec3 soil=mix(vec3(.042,.015,.005),vec3(.17,.062,.014),.47+.28*sin(a*3.)+.17*sin(p.x*51.+p.y*25.));
    float alpha=body*mix(.52+.32*rim+.12*glint,.8,dirt)*smoothstep(0.,2.,life-age);
    gl_FragColor=vec4(mix(water,soil,dirt),alpha*strength);
    #include <colorspace_fragment>
  }`
function stain(){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{
      age:{value:0},life:{value:0},seed:{value:0},dirt:{value:0},strength:{value:0},
    },
    vertexShader:`varying vec2 v; void main(){
      v=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,fragmentShader
  })
  const mesh=new T.Mesh(plane,material)
  mesh.visible=false
  return mesh
}
function flow(){
  const group=new T.Group()
  const material=new T.MeshPhongMaterial({color:0xf8c859,opacity:.61,shininess:95,specular:0xffffff,transparent:true,depthWrite:false})
  const tube=new T.Mesh(new T.CylinderGeometry(.019,.028,1,7),material)
  group.add(tube)
  const geometry=new T.SphereGeometry(.023,6,5)
  for(let j=0;j<10;j++)group.add(new T.Mesh(geometry,material))
  group.visible=false
  return group
}

export class Traces{
  constructor(scene){
    this.scene=scene
    this.spots=[]
    this.flows=new Map()
    this.marker=new T.Mesh(new T.RingGeometry(.86,1,6),new T.MeshBasicMaterial({color:0x71ffdc,transparent:true,depthWrite:false}))
    this.marker.rotation.x=-Math.PI/2
    scene.add(this.marker)
    this.clear()
  }
  clear(){
    for(const spot of this.spots)spot.visible=false
    for(const f of this.flows.values()){
      this.scene.remove(f)
      f.children[0].material.dispose()
      f.children[0].geometry.dispose()
      f.children[1].geometry.dispose()
    }
    this.flows.clear()
    this.marker.visible=false
    this.index=0
  }
  event({unit:u,type,x,z,amount}){
    if(type==='move'){
      this.marker.position.set(x,.11,z)
      this.marker.visible=true
      this.marker.age=0
    }
    if(type!=='wet'&&type!=='soil')return
    const dirt=type==='soil'
    let spot=this.spots.find(m=>m.visible&&m.owner===u&&m.material.uniforms.dirt.value===+dirt&&Math.hypot(x-m.position.x,z-m.position.z)<.58)
    if(!spot){
      const index=this.index++%42
      if(!this.spots[index]){
        this.spots[index]=stain()
        this.scene.add(this.spots[index])
      }
      spot=this.spots[index]
      spot.position.set(x,.066+.0002*index+(dirt?.01:0),z+(dirt?-.1:.08))
      spot.rotation.y=Math.random()*Math.PI
      spot.visible=true
      spot.size=0
      spot.owner=u
    }
    const data=spot.material.uniforms
    data.seed.value=u.id*4.12
    data.dirt.value=+dirt
    data.life.value=dirt?16:12
    data.age.value=0
    data.strength.value=Math.min(1,.42+amount/26)
    spot.target=(dirt?.29:.52)+(dirt?u.soil*.0024:u.wet*.0054)
    if(!dirt){
      if(!this.flows.has(u)){
        const f=flow()
        this.scene.add(f)
        this.flows.set(u,f)
      }
      const f=this.flows.get(u)
      f.visible=true
      f.age=0
      f.duration=.38+amount*.037
    }
  }
  update(dt){
    if(this.marker.visible){
      this.marker.age+=dt
      this.marker.material.opacity=Math.max(0,1-this.marker.age*1.3)
      this.marker.scale.setScalar(.2+.85*this.marker.age)
      this.marker.visible=this.marker.age<.8
    }
    for(const m of this.spots)if(m.visible){
      const data=m.material.uniforms
      data.age.value+=dt
      m.size+=(m.target-m.size)*(1-Math.exp(-3*dt))
      m.scale.set(m.size,1,m.size*.79)
      m.visible=data.age.value<data.life.value
    }
    for(const [u,f] of this.flows)if(f.visible){
      f.age+=dt
      f.visible=f.age<f.duration&&!u.dead
      f.position.set(u.x,.06,u.z)
      f.rotation.y=u.yaw
      const h=(u.id<3?.95:.64)*Math.min(1,10*f.age,8*(f.duration-f.age))
      const stream=f.children[0]
      stream.position.set(.04,h*.5,.08)
      stream.scale.y=h
      stream.rotation.z=.08*Math.sin(f.age*13)
      for(let j=1;j<f.children.length;j++){
        const t=(f.age*3.1+j*.113)%1
        const bead=f.children[j]
        bead.position.set(Math.sin(j*27)*t*.28,4*t*(1-t)*.19,Math.cos(j*27)*t*.28)
        bead.scale.setScalar(1-t)
      }
    }
  }
}
