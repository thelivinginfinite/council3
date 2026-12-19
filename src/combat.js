import * as T from 'three'

const { sin, cos, PI, min, max } = Math
const TAU = PI*2
const clamp = x => max(0, min(1,x))
const ease = x => 1-(1-clamp(x))**3
const mix = (a,b,t) => a+(b-a)*t
const color = n => new T.Color(n)
const white = color(0xfff8d9)
const gold = color(0xffbb36)
const flame = color(0xff601a)
const blood = color(0xff2953)
const jade = color(0x24ffc4)
const sky = color(0x45ceff)
const violet = color(0xb35aff)
const hues = {
  knight:gold, samurai:blood, mage:jade, guard:sky,
  bolt:violet, frost:sky, blast:flame, archer:flame,
  brute:flame, raider:flame, boss:blood
}
const chest = {
  knight:1.66, samurai:1.52, mage:1.61, guard:1.12,
  boss:1.96, brute:1.31, raider:.86, archer:.92
}
const height = u => chest[u.kind] ?? 1

// Every flash, streak and spell on the field shares one streaming mesh.
// Billboards offset their corners in camera space, all other vertices are
// world-space. Keep the buffer bounded even if a whole wave dies at once.
const STRIDE = 10, QUADS = 8192
class LightBatch {
  constructor(scene) {
    this.data = new Float32Array(STRIDE*4*QUADS)
    this.buffer = new T.InterleavedBuffer(this.data,STRIDE).setUsage(T.DynamicDrawUsage)
    const geometry = new T.BufferGeometry()
    for (const [key,n,offset] of [['position',3,0],['tint',4,3],['flare',3,7]]) {
      geometry.setAttribute(key,new T.InterleavedBufferAttribute(this.buffer,n,offset))
    }
    const indices = new Uint16Array(QUADS*6)
    for (let i=0;i<QUADS;i++) {
      const j=i*4
      indices.set([j,j+1,j+2,j,j+2,j+3],i*6)
    }
    geometry.setIndex(new T.BufferAttribute(indices,1))
    geometry.setDrawRange(0,0)
    const material = new T.ShaderMaterial({
      transparent:true, side:T.DoubleSide, forceSinglePass:true, depthWrite:false,
      blending:T.CustomBlending, blendSrc:T.OneFactor, blendDst:T.OneMinusSrcAlphaFactor,
      vertexShader:`
        attribute vec4 tint;
        attribute vec3 flare;
        varying vec4 pigment;
        varying vec2 uvFlare;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          p.xy+=flare.xy*flare.z;
          // Bring the brightest point forward out of the target's torso.
          p.z+=flare.z*.93;
          uvFlare=flare.xy;
          pigment=tint;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec4 pigment;
        varying vec2 uvFlare;
        void main(){
          float r=max(0.,1.-length(uvFlare));
          float alpha=pigment.a*r*r;
          gl_FragColor=vec4(pigment.rgb,1.);
          #include <colorspace_fragment>
          gl_FragColor=vec4(gl_FragColor.rgb*alpha,alpha*.66);
        }`
    })
    this.mesh = new T.Mesh(geometry,material)
    this.mesh.name='Combat effects'
    this.mesh.renderOrder=5
    this.mesh.frustumCulled=false
    this.mesh.raycast=()=>{}
    scene.add(this.mesh)
    this.head=0
  }

  point(x,y,z,c,alpha,dx=0,dy=0,r=0) {
    const v=this.data
    let i=this.head
    if(i>=v.length)return
    v[i++]=x; v[i++]=y; v[i++]=z
    v[i++]=c.r; v[i++]=c.g; v[i++]=c.b; v[i++]=alpha
    v[i++]=dx; v[i++]=dy; v[i++]=r
    this.head=i
  }

  glow(x,y,z,r,c,a) {
    this.point(x,y,z,c,a,-1,-1,r)
    this.point(x,y,z,c,a,1,-1,r)
    this.point(x,y,z,c,a,1,1,r)
    this.point(x,y,z,c,a,-1,1,r)
  }

  crystal(x,z,dx,dz,h,a) {
    const r=h*.144
    for(let i=0;i<5;i++) {
      const u=i*TAU/5, v=(i+1)*TAU/5
      const c=i%2 ? sky : white
      this.point(x+cos(u)*r,.097,z+sin(u)*r,violet,a*.51)
      this.point(x+cos(v)*r,.097,z+sin(v)*r,sky,a*.82)
      this.point(x+.6*dx+cos(v)*r*.72,h*.64,z+.6*dz+sin(v)*r*.72,c,a*.85)
      this.point(x+.6*dx+cos(u)*r*.72,h*.64,z+.6*dz+sin(u)*r*.72,sky,a*.84)
      this.point(x+.6*dx+cos(u)*r*.72,h*.64,z+.6*dz+sin(u)*r*.72,sky,a*.82)
      this.point(x+.6*dx+cos(v)*r*.72,h*.64,z+.6*dz+sin(v)*r*.72,c,a*.83)
      this.point(x+dx,h,z+dz,white,a)
      this.point(x+dx,h,z+dz,white,a)
    }
  }

  // Two perpendicular tapered ribbons keep trails readable at any camera yaw.
  streak(x,y,z,X,Y,Z,width,c,a,tail=.16) {
    const dx=X-x, dz=Z-z, l=Math.hypot(dx,dz)
    const vx=l ? width*dz/l : width, vz=l ? -width*dx/l : 0
    this.point(x-vx*tail,y,z-vz*tail,c,a*tail)
    this.point(x+vx*tail,y,z+vz*tail,c,a*tail)
    this.point(X+vx,Y,Z+vz,c,a)
    this.point(X-vx,Y,Z-vz,c,a)
    const vy=l*width/(Math.hypot(dx,Y-y,dz)||1)
    const k=l ? -width*(Y-y)/(Math.hypot(l,Y-y)*l) : 0
    const u=k*dx, w=l ? k*dz : width
    this.point(x-u*tail,y-vy*tail,z-w*tail,c,a*tail)
    this.point(x+u*tail,y+vy*tail,z+w*tail,c,a*tail)
    this.point(X+u,Y+vy,Z+w,c,a)
    this.point(X-u,Y-vy,Z-w,c,a)
  }

  arc(x,y,z,r,width,c,a,start=0,sweep=TAU,slash=false,rise=0) {
    const count=Math.max(8,Math.ceil(9*sweep))
    for(let i=0;i<=count;i++) {
      const t=i/count, angle=start+sweep*t
      const dx=sin(angle), dz=cos(angle), h=y+rise*t
      const taper=slash ? sin(t*PI)**.72 : 1
      const inner=r-width*taper
      if(i) {
        this.point(x+r*dx,h,z+r*dz,c,a*taper)
        this.point(x+inner*dx,h,z+inner*dz,c,a*taper*.11)
      }
      if(i<count) {
        this.point(x+inner*dx,h,z+inner*dz,c,a*taper*.11)
        this.point(x+r*dx,h,z+r*dz,c,a*taper)
      }
    }
  }

  flush() {
    this.mesh.visible=this.head>0
    this.mesh.geometry.setDrawRange(0,6*this.head/(STRIDE*4))
    if (this.head) {
      this.buffer.clearUpdateRanges()
      this.buffer.addUpdateRange(0,this.head)
      this.buffer.needsUpdate=true
    }
    this.head=0
  }
}

export class Combat {
  constructor(scene) {
    this.batch=new LightBatch(scene)
    this.effects=[]
    this.chain=0
    this.impact=null
  }

  add(life,draw,delay=0) {
    if (this.effects.length<320) this.effects.push({age:-delay,life,draw})
  }

  update(dt) {
    let write=0
    for (const fx of this.effects) {
      fx.age+=dt
      if(fx.age>=fx.life)continue
      if(fx.age>=0)fx.draw(this.batch,fx.age/fx.life)
      this.effects[write++]=fx
    }
    this.effects.length=write
    this.batch.flush()
    this.impact=null
  }

  clear() {
    this.effects.length=0
    this.impact=null
    this.batch.flush()
  }

  dispose() {
    this.clear()
    this.batch.mesh.removeFromParent()
    this.batch.mesh.geometry.dispose()
    this.batch.mesh.material.dispose()
  }

  event(e) {
    const {type,unit:u,x,z}=e
    if(type==='attack')return this.attack(e)
    if(type==='cast')return this.cast(e)
    // Damage is resolved immediately in the simulation. Match the flash and
    // debris to the end of the corresponding weapon swing or projectile.
    const hit=this.impact
    const matched=hit && Math.hypot(x-hit.x,z-hit.z)<=hit.r+.055
    const delay=matched ? hit.delay : 0
    switch(type) {
      case 'hit': {
        const c=u.shield ? sky : matched ? hit.c : u.bounty ? gold : flame
        const scale=min(1.18,.53+e.amount*.006)
        this.burst(x,height(u),z,c,scale,5,delay)
        break
      }
      case 'death': {
        const c=u.bounty ? flame : sky
        const r=u.kind==='boss' ? 2.73 : 1.16
        this.wave(x,z,r,c,.48,delay)
        this.burst(x,height(u),z,c,r,12,delay)
        this.lift(x,z,c,r,delay+.12)
        break
      }
      case 'build':
        this.wave(x,z,2.24,gold,.62)
        this.lift(x,z,hues[u.type],1.63)
        this.burst(x,2.32+.4*(u.level-1),z,gold,1,12,.13)
        break
      case 'sell':
        this.wave(x,z,1.42,gold,.36)
        break
      case 'heal':
      case 'respawn':
        this.lift(x,z,type==='heal' ? jade : sky,1.16)
        this.wave(x,z,1.48,jade,.57)
        break
      case 'breach':
        this.burst(x,1.7,z,blood,2,21)
        this.wave(x,z,3.86,flame,.6)
        break
      case 'wave':
        this.wave(x,z,4.15,blood,1)
        this.burst(x,1.61,z,flame,2.2,14)
        break
    }
  }

  burst(x,y,z,c,size,n,delay=0) {
    const angle=Math.random()*TAU
    this.add(.21+size*.125,(b,t)=>{
      const alpha=(1-t)**2
      b.glow(x,y,z,size*(1.59+t),c,alpha)
      b.glow(x,y,z,size*.83,white,alpha)
      const r=size*ease(t)
      for(let i=0;i<n;i++) {
        const a=angle+i*2.4, d=r*(.72+.471*cos(i*19.17))
        const dx=sin(a)*d, dz=cos(a)*d, dy=r*(.43+sin(i*11.42)*.73)-t*t*size*.72
        const s=.41+.49*t
        b.streak(x+dx*s,y+dy*s,z+dz*s,x+dx,y+dy,z+dz,size*.049,i%3?c:white,1-t)
      }
    },delay)
  }

  lift(x,z,c,r,delay=0) {
    this.add(.98,(b,t)=>{
      for(let i=0;i<19;i++) {
        const a=i*2.4+t*.7, d=r*(.74+.29*cos(i*7.83))
        const px=x+sin(a)*d,pz=z+cos(a)*d
        const y=.21+t*(2.02+cos(i*7.17))*r
        const strength=sin(t*PI)
        b.streak(px,y-.65*strength,pz,px,y,pz,.048,c,strength)
        b.glow(px,y,pz,.231,white,strength)
      }
    },delay)
  }

  wave(x,z,r,c,life,delay=0) {
    this.add(life,(b,t)=>{
      const s=r*(.13+.87*ease(t)), a=1-t
      b.arc(x,.151,z,s,min(s,r*.201),c,a*.86)
      b.arc(x,.158,z,s,.079,white,a*.89)
    },delay)
  }

  attack(e) {
    const {unit:u,x,z,tx,tz,target}=e
    const k=u.type ?? u.kind
    const c=e.chain ? sky : hues[k]
    const y=u.level ? 2.48+.4*(u.level-1) : height(u)
    const ty=height(target)
    const distance=Math.hypot(tx-x,tz-z)
    let delay=.142
    if(e.chain) {
      delay=.073+this.chain++*.043
      this.lightning(x,y,z,tx,ty,tz,delay)
    } else if(u.type || k==='mage' || k==='archer') {
      const blast=k==='blast', shot=k==='archer'
      delay=min(.39,.12+distance*(blast ? .036 : .022))
      const arc=blast ? 2.14 : shot ? .94 : .56
      const width=blast ? .216 : shot ? .056 : .132
      const startY=y+(k==='mage' ? .77 : 0)
      this.add(delay,(b,t)=>{
        let px=x,py=startY,pz=z
        for(let i=0;i<=7;i++) {
          const f=i/7, s=max(0,t-(1-f)*.69)
          const X=mix(x,tx,s), Y=mix(startY,ty,s)+4*arc*s*(1-s), Z=mix(z,tz,s)
          if(i && s>0) {
            b.streak(px,py,pz,X,Y,Z,width*f,c,f*.82,.73)
            if(i>4)b.streak(px,py,pz,X,Y,Z,width*.34,white,f,.813)
          }
          px=X; py=Y; pz=Z
        }
        b.glow(px,py,pz,width*6.82,c,1)
        b.glow(px,py,pz,width*3.26,white,1)
      })
      if(blast || k==='frost') {
        this.wave(tx,tz,blast ? 2.8 : 2.2,c,.418,delay)
        if(blast)this.burst(tx,.6,tz,flame,1.58,16,delay)
        else this.shards(tx,tz,1.92,1.13,delay)
      }
    } else {
      const angle=Math.atan2(tx-x,tz-z)
      const size=k==='boss' || k==='samurai' ? .69 : k==='raider' ? .24 : .44
      const r=max(.88,distance+.118)
      this.add(.285,(b,t)=>{
        const a=angle-2.41+2.63*t
        const opacity=sin(PI*t)
        b.arc(x,ty+.47,z,r,size,c,.95*opacity,a,2.16,true,-.82)
        b.arc(x,ty+.47,z,r-.04,.107,white,.86*opacity,a,2.16,true,-.82)
      },.034)
    }
    this.impact={x:tx,z:tz,r:k==='blast'?2.8:k==='frost'?2.2:0,c,delay}
  }

  lightning(x,y,z,X,Y,Z,delay) {
    this.add(.324,(b,t)=>{
      const a=(1-t)*(.79+.21*sin(t*27))
      let px=x,py=y,pz=z
      for(let i=1;i<=11;i++) {
        const f=i/11, d=.26*sin(PI*f), seed=i*17.632+Math.floor(t*5)
        const q=mix(x,X,f)+sin(seed)*d
        const h=mix(y,Y,f)+cos(seed*2)*d
        const w=mix(z,Z,f)+cos(seed)*d
        b.streak(px,py,pz,q,h,w,.139,sky,a*.41,1)
        b.streak(px,py,pz,q,h,w,.056,white,a,.92)
        px=q; py=h; pz=w
      }
    },delay-.047)
  }

  shards(x,z,r,height,delay) {
    this.add(.625,(b,t)=>{
      const n=height>2 ? 18 : 9
      for(let i=0;i<n;i++) {
        const a=i*TAU/n
        const d=r*(.73+.216*sin(i*8.15))
        const h=height*(.83+.37*cos(i*13.243))*ease(t*4)*(1-t*t)
        const dx=d*sin(a), dz=d*cos(a)
        b.crystal(x+dx,z+dz,.24*dx,.24*dz,h+.16,1-t)
        b.glow(x+dx*1.24,h+.16,z+dz*1.24,.382,white,1-t)
      }
    },delay)
  }

  cast({unit:u,slot,x,z,tx,tz,radius:r}) {
    const mage=u.kind==='mage', knight=u.kind==='knight'
    const c=mage ? (slot===1 ? jade : sky) : knight ? gold : blood
    this.chain=0
    this.burst(x,1.4,z,c,1.44,11)
    if(mage && slot===0)return // Individual lightning jumps arrive as attacks.
    const delay=slot===2 ? .263 : .115
    this.impact={x:tx,z:tz,r,c,delay}
    this.wave(tx,tz,r,c,.679,delay)
    if(slot===1) {
      this.lift(x,z,c,1.41)
      this.add(.822,(b,t)=>{
        const s=r*ease(t), a=sin(PI*t)
        for(let i=0;i<12;i++) {
          const angle=i*PI/6-.58*t
          const X=x+s*sin(angle), Z=z+s*cos(angle)
          b.streak(X,.19,Z,X,.19+1.33*a,Z,.067,c,a)
          b.glow(X,.43,Z,.69,c,a)
        }
      })
      return
    }
    if(slot===0 || !mage && !knight) {
      // Interleaved sword crescents. Phoenix Dive adds a second rising spiral.
      const count=slot===0 ? 2 : 4
      this.add(.576,(b,t)=>{
        const s=r*(.241+.759*ease(t)), alpha=sin(PI*t)
        for(let i=0;i<count;i++) {
          const a=i*TAU/count+t*5
          const h=.23+.14*i, rise=i>1 ? 2.78*t : .587
          b.arc(tx,h,tz,s,.858,i>1?flame:c,alpha,a,2.99,true,rise)
          b.arc(tx,h,tz,s-.06,.155,white,alpha*.94,a,2.99,true,rise)
        }
      })
    }
    if(slot!==2)return
    // Etched circles mark an ultimate's exact damage radius.
    this.add(.923,(b,t)=>{
      const strength=min(1,t*6)*(1-t*t)
      b.arc(tx,.163,tz,r,.136,c,strength)
      b.arc(tx,.161,tz,r*.852,.092,white,strength*.673)
      for(let i=0;i<12;i++) {
        const a=i*PI/6+t*.48
        const dx=r*sin(a), dz=r*cos(a)
        b.streak(tx+dx*.808,.178,tz+dz*.808,tx+dx*.952,.178,tz+dz*.952,.105,c,strength)
      }
    })
    if(mage)this.shards(tx,tz,r,2.93,delay)
    this.add(.523,(b,t)=>{
      const a=sin(PI*t), start=8.31*clamp(1-t*4)+.15
      const dx=knight ? 0 : 3
      b.streak(tx+dx,8.5,tz,tx,start,tz,1.194*a,c,.65*a,.28)
      b.streak(tx+dx,8.5,tz,tx,start,tz,.415*a,white,.89*a,.29)
      b.glow(tx,start,tz,3.21,c,.91*a)
    },delay-.122)
    this.burst(tx,.73,tz,c,2.35,28,delay)
  }
}
