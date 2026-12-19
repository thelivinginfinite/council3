import * as T from 'three'
import { PATH, PADS, SHOP, BATH } from './game.js'

const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos
const road = new T.CatmullRomCurve3(PATH.map(({x,z})=>new T.Vector3(x,0,z)), false, 'catmullrom')
const samples = road.getSpacedPoints(90)
let seed
const rnd = () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296)
const pick = arr => arr[Math.floor(rnd()*arr.length)]
const between = (a,b)=>a+(b-a)*rnd()
const size = 80
function canvas(n){
  const c=document.createElement('canvas')
  c.width=c.height=n
  return c.getContext('2d')
}
function wash(ctx,x,z,r,color){
  const g=ctx.createRadialGradient(x,z,0,x,z,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color.slice(0,7)+'00')
  ctx.fillStyle=g
  ctx.fillRect(x-r,z-r,r*2,r*2)
}

// Paving is laid in curved rows following the same spline the invaders walk.
function paving(ctx, curve, width, main){
  const length = curve.getLength()
  function at(d,v){
    const t = T.MathUtils.clamp(d/length,0,1), p=curve.getPointAt(t), a=curve.getTangentAt(t)
    return [p.x-v*a.z,p.z+v*a.x]
  }
  const pts=curve.getSpacedPoints(Math.ceil(length*4))
  ctx.lineJoin='round'
  ctx.lineCap='round'
  for(const [w,c] of [[1.9,'#91a14c35'],[1.2,'#9fa85961'],[.62,'#c6ad7077'],[.23,'#c1a16a'],[0,'#8f7c60']]){
    ctx.lineWidth=width+w
    ctx.strokeStyle=c
    ctx.beginPath()
    pts.forEach(p=>ctx.lineTo(p.x,p.z))
    ctx.stroke()
  }
  for(let i=0;i<length*16;i++){
    const [x,z]=at(rnd()*length,(rnd()>.5?-1:1)*(width/2+rnd()*.8))
    ctx.fillStyle=pick(['#6558434a','#d7c28988','#a5985c','#b8bb6e'])
    ctx.beginPath()
    ctx.ellipse(x,z,.045+rnd()*.2,.03+rnd()*.1,rnd()*TAU,0,TAU)
    ctx.fill()
  }
  const rows=main?7:4
  for(let row=0;row<rows;row++){
    const edge=row===0||row===rows-1
    let d=0
    const step=width/(rows-1)
    const v=row===0?-width/2:-width/2+(row-.5)*step
    const w=edge?step/2:step
    while(d<length-.04){
      const len=Math.min(between(.67,1.46)*(edge?.73:1),length-d)
      const a=d+.017,b=d+len-.017,f=v+.014,g=v+w-.014, k=.022+rnd()*.09
      const tile=[at(a,f+k),at(a+k,f),at(b-k,f),at(b,f+k),at(b,g-k),at(b-k,g),at(a+k,g),at(a,g-k)]
      ctx.fillStyle=edge?pick(['#c5b389','#b6926b','#d4bd8d']):pick(['#cfb994','#c8b28b','#b6a887','#cbb68b','#d3bc90','#c3ad89','#d6c098'])
      ctx.beginPath()
      for(const p of tile)ctx.lineTo(...p)
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth=.043
      ctx.strokeStyle='#fff4ca77'
      ctx.beginPath()
      for(const p of tile.slice(0,4))ctx.lineTo(...p)
      ctx.stroke()
      ctx.strokeStyle='#705e414f'
      ctx.beginPath()
      for(const p of tile.slice(4))ctx.lineTo(...p)
      ctx.stroke()
      d+=len
    }
  }
  for(let i=0;i<length*6;i++){
    const [x,z]=at(rnd()*length,(rnd()-.5)*width)
    wash(ctx,x,z,.22+rnd()*.94,pick(['#ffe7ac4a','#f6cf8d58','#80653b2a','#7b6b4428']))
  }
}

function landscape(){
  const n=3072, c=canvas(n), px=n/size
  c.scale(px,px)
  c.translate(40,40)
  c.fillStyle='#477a4a'
  c.fillRect(-40,-40,size,size)
  for(let i=0;i<1300;i++){
    const x=between(-36,36),z=between(-30,30)
    wash(c,x,z,1+rnd()*6,pick(['#103e40aa','#428357cc','#63893dcc','#9bb84288','#c2ce525e','#124b4099']))
  }
  for(let i=0;i<30000;i++){
    const x=between(-32,32), z=between(-23,23)
    c.fillStyle=pick(['#d5df6719','#a0bb4733','#143c4522','#143c4522','#1c675435'])
    c.beginPath()
    c.ellipse(x,z,rnd()*.43,.02+rnd()*.23,rnd()*TAU,0,TAU)
    c.fill()
  }
  for(let i=0;i<50000;i++){
    const x=between(-25,28),z=between(-17,17)
    c.fillStyle=pick(['#c3de7755','#aacc564a','#7bb85162','#142f4448'])
    c.fillRect(x,z,.035+rnd()*.095,.025+rnd()*.04)
  }
  const branch = (...pts)=>new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z)))
  paving(c,branch([-14,-6],[-14,-2],[-13,1],[-10,4]),1.8)
  paving(c,branch([-8,-8],[-8,-3],[-8.4,.3],[-7.5,3.3]),1.6)
  paving(c,road,4.15,true)
  for(const p of PADS)wash(c,p.x,p.z,2.5,'#867442ef')
  for(const p of [BATH,SHOP])wash(c,p.x,p.z,3.8,'#645947ee')
  // Noise at several scales breaks up the stone, grass and penumbra.
  c.save()
  c.resetTransform()
  c.globalCompositeOperation='overlay'
  for(const [s,a] of [[96,.24],[300,.15],[850,.13],[n,.12]]){
    const l=canvas(s), im=l.createImageData(s,s)
    for(let i=0;i<im.data.length;i+=4){
      im.data[i]=im.data[i+1]=im.data[i+2]=rnd()*255
      im.data[i+3]=255
    }
    l.putImageData(im,0,0)
    c.globalAlpha=a
    c.drawImage(l.canvas,0,0,n,n)
  }
  c.restore()
  return c
}
function meadow(x,z,r){
  return !samples.some(p=> (p.x-x)**2+(p.z-z)**2 < (2.26+r)**2)
    && !PADS.some(p=> (p.x-x)**2+(p.z-z)**2 < (1.55+r)**2)
    && ![BATH,SHOP].some(p=> (p.x-x)**2+(p.z-z)**2 < (2.4+r)**2)
    && Math.abs(x-9.5)>1.65+r
}

const color=(v,m=1)=>new T.Color(v).multiplyScalar(m)
const box=new T.BoxGeometry(2,2,2).toNonIndexed()
const gem=new T.OctahedronGeometry(1)
const pebble=new T.IcosahedronGeometry(1)
const boulder=new T.DodecahedronGeometry(1)
const pole=new T.CylinderGeometry(.8,1,2,7).toNonIndexed()
const matrix=new T.Matrix4(), vec=new T.Vector3()
class Scenery {
  positions=[]
  colors=[]
  vertex(x,y,z,c){
    this.positions.push(x,y,z)
    this.colors.push(c.r,c.g,c.b)
  }
  shape(geometry,x,y,z,w,h,d,col,yaw=0,tilt=0,sway=0){
    matrix.makeRotationFromEuler(new T.Euler(tilt,yaw,sway))
    matrix.scale(vec.set(w,h,d))
    matrix.setPosition(x,y,z)
    const vertices=geometry.attributes.position
    const bottom=color(col,.50), top=color(col,1.21), shade=new T.Color()
    for(let i=0;i<vertices.count;++i){
      vec.fromBufferAttribute(vertices,i)
      shade.lerpColors(bottom,top,.5+.5*vec.y)
      vec.applyMatrix4(matrix)
      this.vertex(vec.x,vec.y,vec.z,shade)
    }
  }
  pine(x,z,h,y=0){
    this.shape(pole,x,y+h*.25,z,h*.054,h*.25,h*.054,0x5b3730)
    const leaf=pick([0x287558,0x237b61,0x1c7361,0x2a8460,0x318260,0x2c7572])
    const light=pick([0x8cb74e,0x60a855,0x62ae77,0x43a692])
    for(let l=0;l<5;l++){
      const radius=h*(.30-.041*l), base=y+(.12+l*.147)*h
      const phase=rnd()*TAU, n=14
      const rim=[]
      for(let i=0;i<n;i++){
        const a=i*TAU/n+phase
        const r=radius*(i%2===0?between(.83,1.16):between(.52,.76))
        rim.push([x+r*cos(a),base+h*between(-.04,.045)+(i%2)*.075*h,z+r*sin(a)])
      }
      for(let i=0;i<n;i++){
        const left=rim[i],right=rim[(i+1)%n]
        const c=color(leaf,.48+l*.10).lerp(color(light),l*.11)
        const tip=color(light,.57+l*.17)
        this.vertex(...left,c)
        this.vertex(x,base+(.37-.014*l)*h,z,tip)
        this.vertex(...right,c)
        this.vertex(...left,color(0x11363b))
        this.vertex(...right,color(0x11363b))
        this.vertex(x,base+.05*h,z,color(0x123038))
      }
    }
  }
  blossom(x,z,h){
    this.shape(pole,x,h*.34,z,.19,h*.34,.19,0x563640,0,0,.13)
    for(let i=0;i<6;i++){
      const a=i*TAU/6, r=h*.22
      this.shape(pole,x+.47*r*sin(a),h*.51,z+.47*r*cos(a),.115,h*.19,.115,0x583043,a,.75)
      for(let j=0;j<6;j++){
        const b=j*TAU/6
        const cx=x+r*(sin(a)+.68*sin(b)),cy=h*(.64+rnd()*.22),cz=z+r*(cos(a)+.65*cos(b))
        this.shape(boulder,cx,cy,cz,r*between(.65,1),r*.64,r,pick([0xc03d76,0xd8578d,0xec79a0,0xff91b3]),a)
        for(let k=0;k<6;k++){
          const f=a+b+k*1.57
          this.shape(pebble,cx+r*.66*sin(f),cy+.5*r,cz+r*.66*cos(f),r*.38,r*.26,r*.37,
            [0xffa8c8,0xffbfd4,0xf189ae,0xff95ac][k%4],f)
        }
      }
    }
    this.shape(boulder,x,.9*h,z,h*.27,h*.21,h*.26,0xffa1bc)
  }
  bank(x,z,size){
    this.shape(boulder,x,-.13,z,size,size*between(.44,.97),size*.84,
      pick([0x546565,0x727977,0x81857a,0x6a7974,0x455660]),rnd()*TAU,rnd(),rnd())
  }
  mesh(scene,lit=true){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    if(lit)g.computeVertexNormals()
    const m=lit?new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95}):new T.MeshBasicMaterial({vertexColors:true})
    const obj=new T.Mesh(g,m)
    obj.castShadow=obj.receiveShadow=lit
    scene.add(obj)
    return obj
  }
}
function plants(scene,c,staticSet,glow){
  const detail=new Scenery()
  for(let i=0;i<11000;i++){
    const x=between(-23,30),z=between(-18,20)
    if(!meadow(x,z,0)||x<-16||((Math.abs(x+14)<1||Math.abs(x+8)<1)&&z<3&&z>-8))continue
    const h=.09+rnd()**3*.36, a=rnd()*TAU
    const tips=color(pick([0x9bc544,0x568a40,0x779944,0xb7cb5b,0xb4d752,0x61a74f]))
    const root=color(0x244b38)
    for(let j=-1;j<=1;j++){
      const b=a+j*2,dx=.09*sin(b),dz=.09*cos(b)
      detail.vertex(x-dz,.01,z+dx,root)
      detail.vertex(x+dx*3,h*rnd()+h*.5,z+dz*3,tips)
      detail.vertex(x+dz,.01,z-dx,root)
    }
    if(h>.37){
      const flower=pick([0xe7c3ff,0xffc637,0xf8e7ce,0x9c7bea,0xff94b9])
      for(let k=0;k<4;k++){
        detail.shape(gem,x+between(-.26,.26),between(.17,.34),z+between(-.24,.24),.085,.095,.077,flower)
      }
    }
  }
  for(let i=0;i<450;i++){
    const x=between(-21,33),z=between(-28,27)
    if(!meadow(x,z,.7))continue
    const far=z<-14 || z>14 || x>23
    if(!far)continue
    const h=between(2.75,7)
    wash(c,x,z,h*.65,'#0f2b35de')
    if(rnd()<.82)staticSet.pine(x,z,h)
    else staticSet.bank(x,z,h*.6)
  }
  // Curated silhouettes frame the playable clearing.
  const groves=[
    [-18,-10,5],[-16,-11,4],[-11,-13,4],[-5,-11,3],[1,-11,5],[5,-13,2],
    [13,-12,2],[15,3,2.7],[18,6,4],[21,1,4],[15,11,4],[8,13,4],
    [.5,12.5,3],[-8,13,3],[-14,13,3],[-17,11,2.8],
  ]
  for(const [cx,cz,h] of groves){
    wash(c,cx,cz,4,'#143637f4')
    for(let j=0;j<18;j++){
      const x=cx+between(-2.9,2.9),z=cz+between(-1.9,1.9)
      if(!meadow(x,z,.66))continue
      if(j%3===0)staticSet.pine(x,z,h*between(.72,1.37))
      else if(j%3===1)staticSet.bank(x,z,between(.45,1.5))
      else staticSet.shape(boulder,x,.25,z,1.16,.8,1.05,pick([0x457b34,0x458b42,0x578d3b]))
    }
  }
  for(const [x,z,h] of [[-17,-5,4.5],[-11.4,-10,3.9],[-2,-8.1,4.1],[12.8,5.7,4.6],[21.3,-5,4.8],[-15,9.4,4.3]]){
    wash(c,x,z,h*.66,'#202735b0')
    staticSet.blossom(x,z,h)
  }
  for(const [x,z] of [[2.4,5.2],[14,-9.7],[20,-1],[2.3,-9],[-1.3,-6],[-7,9.5],[12,2.8]]){
    wash(c,x,z,2.45,'#172d3ac7')
    for(let i=0;i<14;i++)staticSet.bank(x+between(-1.3,1.3),z+between(-.75,.75),between(.28,.94))
    for(let i=-2;i<=2;i++){
      staticSet.shape(gem,x+i*.27,.69+between(0,.7),z+rnd()*.4,.28,between(.65,1.37),.32,pick([0x4fdedc,0x2d94ac,0x2e75a1]),1,.26,-i*.3)
    }
  }
  for(let i=0;i<124;i++){
    const z=between(-25,24)
    if(Math.abs(z+4)<2.38)continue
    for(const s of [-1,1]){
      const x=9.5+s*between(1.53,2.1)
      staticSet.bank(x,z,between(.12,.67))
      if(rnd()>.62){
        for(let k=0;k<4;k++)staticSet.shape(gem,x+rnd()*.3,.32,z+rnd()*.36,.105,between(.36,.79),.11,0x78a555,0,rnd()-.5,rnd()-.5)
      }
    }
  }
  detail.mesh(scene).castShadow=false
}

function bridge(set,glow){
  // Inlaid compass and brass corner straps in the crossing.
  for(let j=0;j<28;j++){
    const a=j*TAU/28
    for(const r of [1.33,1.49]){
      set.shape(box,9.5+r*sin(a),.046,-4+r*cos(a),.153,.01,.038,0xb38248,a)
    }
    if(j%7===0){
      set.shape(gem,9.5+sin(a)*.73,.057,-4+cos(a)*.73,.27,.035,.79,0x646575,a)
      set.shape(gem,9.5+sin(a)*.75,.084,-4+cos(a)*.75,.18,.023,.65,0xf6d591,a)
    }
  }
  for(const a of [0,Math.PI*.25]){
    set.shape(box,9.5,.06,-4,.44,.017,.44,0xa26833,a)
    set.shape(box,9.5,.086,-4,.36,.01,.36,0xe2bb74,a)
  }
  set.shape(gem,9.5,.112,-4,.37,.024,.37,0x388799)
  for(const x of [7.03,11.97]){
    set.shape(box,x,.047,-4,.094,.017,2.25,0xaa8652)
    for(let j=-5;j<=5;j++) set.shape(gem,x,.072,-4+j*.41,.071,.037,.117,0xffdc89)
  }
  set.shape(box,9.5,-.34,-4,2.4,.30,2.46,0x53566a)
  for(let i=0;i<10;i++){
    for(let j=0;j<6;j++){
      set.shape(box,7.16+i*.52,-.08,-6+j*.8,.248,.115,.394,pick([0xc0a78c,0xcdb896,0xb5a28b]))
    }
  }
  for(const s of [-1,1]){
    const z=-4+s*2.34
    set.shape(box,9.5,.21,z,2.73,.21,.17,0x686177)
    set.shape(box,9.5,.45,z,2.74,.09,.24,0xd9bd94)
    set.shape(box,9.5,.34,z,2.74,.035,.235,0xd49034)
    for(const x of [6.97,9.5,12.03]){
      set.shape(box,x,.39,z,.28,.46,.28,0xaba59a)
      set.shape(box,x,.87,z,.36,.095,.36,0x586177)
      set.shape(box,x,.97,z,.29,.06,.29,0xc99449)
      if(x===9.5)continue
      set.shape(pole,x,1.22,z,.18,.3,.18,0x423557)
      set.shape(pole,x,1.47,z,.32,.10,.32,0xe3a74a)
      glow.shape(gem,x,1.83,z,.22,.48,.22,0xffd769)
    }
  }
}

function rapids(scene){
  const mat = new T.ShaderMaterial({
    uniforms:{t:{value:0}},
    vertexShader:`varying vec2 loc;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        loc=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 loc;
      uniform float t;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 uv=loc-vec2(0,t*1.15);
        float n=noise(uv*vec2(3.,1.1))+noise(uv*vec2(6.,2.)+t*.3)*.52;
        float edge=abs(loc.x-9.5)+.45*n;
        float f=noise(uv*vec2(13.,6.)+n);
        float rim=smoothstep(1.3,1.95,edge);
        vec3 c=mix(vec3(.014,.17,.29),vec3(.01,.54,.55),rim*.72+n*.44);
        c+=vec3(.44,.82,.86)*(smoothstep(.73,.91,f)*rim+smoothstep(1.76,1.93,edge))*.73;
        float light=noise(uv*vec2(3.,14.)+n+f*.16);
        c+=vec3(.56,.9,.94)*smoothstep(.80,.99,light)*(.22+.78*rim);
        c*=.47+.53*smoothstep(2.2,3.6,abs(loc.y+3.65));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(5.5,80),mat)
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(9.5,-.165,0)
  scene.add(mesh)
  return mat.uniforms.t
}

function sunMotes(scene){
  // Thin veils of pollen, pink petals and reflected torchlight.
  const dust=canvas(64)
  wash(dust,32,32,32,'#fff6c1ff')
  wash(dust,32,32,13,'#fffffcff')
  const map=new T.CanvasTexture(dust.canvas)
  const objects=[]
  for(const x of [6.97,12.03])for(const z of [-6.34,-1.66]){
    const lamp=new T.Sprite(new T.SpriteMaterial({
      map,color:0xff9a34,depthWrite:false,blending:T.AdditiveBlending,opacity:.94,
    }))
    lamp.position.set(x,1.93,z)
    scene.add(lamp)
    objects.push(lamp)
  }
  const pos=[],sizes=[]
  for(const [x,z] of [[-17,-5],[-11,-10],[-2,-8],[13,6],[21,-5],[-15,9]]){
    for(let i=0;i<37;i++){
      pos.push(x+between(-2,2),between(.08,4.5),z+between(-2,2))
      sizes.push(between(.7,1.3))
    }
  }
  const g=new T.BufferGeometry()
  const attr=new T.Float32BufferAttribute(pos,3)
  g.setAttribute('position',attr)
  const petals=new T.Points(g,new T.PointsMaterial({size:.075,color:0xffb3cb,opacity:.84,transparent:true,depthWrite:false}))
  scene.add(petals)
  return time=>{
    objects.forEach((o,j)=>o.scale.setScalar(1.81+.22*sin(j+time*7.1)))
    for(let j=0;j<pos.length;j+=3){
      const y=(pos[j+1]-time*sizes[j/3]*.54%4.5+4.5)%4.5
      attr.array[j]=pos[j]+(4.5-y)*.61+sin(time*1.6+j)*.32
      attr.array[j+1]=y
      attr.array[j+2]=pos[j+2]+cos(j+time)*.47
    }
    attr.needsUpdate=true
  }
}

export function buildValley(scene){
  seed=1284
  const c=landscape()
  const set=new Scenery(),glow=new Scenery()
  plants(scene,c,set,glow)
  bridge(set,glow)
  const mountains=set.mesh(scene)
  // Mottle the cliff faces and tree crowns with a soft pigment pattern.
  const pigment=canvas(256)
  for(let i=0;i<28000;i++){
    pigment.fillStyle=pick(['#fcf9c729','#8594ba1e','#372a411c'])
    pigment.fillRect(256*rnd(),256*rnd(),1+9*rnd(),1+5*rnd())
  }
  const grain=new T.CanvasTexture(pigment.canvas)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  mountains.material.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:grain}
    shader.vertexShader='varying vec3 grove;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngrove=position;')
    shader.fragmentShader='uniform sampler2D grain; varying vec3 grove;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvTree=(grove.xz+grove.y*vec2(.46,1.))*vec2(.19,.17);
      float light=texture2D(grain,uvTree).r;
      diffuseColor.rgb*=.55+light*.76;
      diffuseColor.rgb*=.7+.3*smoothstep(.1,2.8,grove.y);
      diffuseColor.rgb*=1.16-.33*smoothstep(8.,15.,abs(grove.z));
    `)
  }
  glow.mesh(scene,false)
  const texture=new T.CanvasTexture(c.canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  const terrain=new T.MeshStandardMaterial({map:texture,roughness:1})
  for(const [x1,x2] of [[-40,7.8],[11.2,40]]){
    const geo=new T.PlaneGeometry(x2-x1,80,1,240)
    geo.rotateX(-Math.PI/2)
    geo.translate((x1+x2)/2,0,0)
    const pos=geo.attributes.position
    for(let i=0;i<pos.count;i++){
      const z=pos.getZ(i),x=pos.getX(i)
      if(Math.abs(x-9.5)<2){
        pos.setX(i,x+(.17*sin(1.3*z+x)+.21*cos(2.65*z+x)+.23*sin(z*.6))*Math.min(1,Math.abs(z+4)*.35))
      }
      geo.attributes.uv.setX(i,.5+pos.getX(i)/80)
    }
    const land=new T.Mesh(geo,terrain)
    land.receiveShadow=true
    scene.add(land)
  }
  const tick=rapids(scene), wind=sunMotes(scene)
  const motes=new T.BufferGeometry(), positions=[]
  for(let j=0;j<260;j++)positions.push(between(-22,24),between(.3,6),between(-14,14))
  motes.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const glowCanvas=canvas(32)
  wash(glowCanvas,16,16,16,'#ffec8fff')
  wash(glowCanvas,16,16,6,'#ffffeaff')
  const sparks=new T.Points(motes,new T.PointsMaterial({size:.18,color:0xffe998,map:new T.CanvasTexture(glowCanvas.canvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(sparks)
  return {mountains,update(t){
    tick.value=t
    wind(t)
    sparks.position.set(1.3*sin(.22*t),.4*sin(.55*t),.7*cos(.49*t))
    sparks.material.opacity=.7+.24*sin(2*t)
  }}
}
