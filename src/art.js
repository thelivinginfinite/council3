const sheets = {}
export async function preload(){
  await Promise.all(['knight','samurai','mage','skills'].map(key=>{
    const img=sheets[key]=new Image()
    img.src='./art/'+key+'.png'
    return img.decode()
  }))
}
export function mood(u){
  if(u.dead)return 'Fallen'
  if(u.action==='bath')return 'Resting'
  if(u.fear>=70)return 'Terrified'
  if(u.fear>=40||u.hp<u.maxHp*.3)return 'Afraid'
  if(u.soil>0||u.wet>0)return 'Uneasy'
  return u.action==='battle'?'Focused':'Composed'
}

const cuts={
  knight:{eye:100,cx:277,belt:477,center:291,leg:660,left:190,right:383,half:72,buckle:292},
  samurai:{eye:150,cx:286,belt:611,center:300,leg:810,left:157,right:457,half:91,buckle:299},
  mage:{eye:154,cx:296,belt:589,center:314,leg:770,left:230,right:390,half:77,buckle:330},
}
function cloth(c,u,gear){
  const {center:x,leg:y,belt,left,right}=cuts[u.kind]
  // The hem, width and trim change to indicate the fitted liner under the uniform.
  if(gear){
    const {half:w,buckle}=cuts[u.kind]
    const h=gear*12+9
    c.save()
    c.translate(buckle,belt+(u.kind==='knight'?12:17))
    c.rotate(u.kind==='mage'?.12:0)
    c.translate(-x,-belt)
    const grad=c.createLinearGradient(x-w,0,x+w,0)
    const hue=gear===2?['#342943','#816999','#3c3351']:['#153c49','#599d9e','#173040']
    grad.addColorStop(0,hue[0])
    grad.addColorStop(.55,hue[1])
    grad.addColorStop(1,hue[2])
    c.beginPath()
    c.moveTo(x-w,belt-7)
    c.quadraticCurveTo(x,belt+12,x+w,belt-7)
    c.lineTo(x+w+3,belt+h-6)
    c.quadraticCurveTo(x,belt+h+22,x-w-3,belt+h-6)
    c.closePath()
    c.fillStyle=grad
    c.fill()
    c.lineWidth=3;c.strokeStyle='#6c472a';c.stroke()
    c.lineWidth=1;c.strokeStyle='#f9d595';c.stroke()
    for(let j=0;j<9;j++){
      const xx=x+Math.cos(j*12)*w
      c.strokeStyle='#12082146'
      c.lineWidth=1.8
      c.beginPath()
      c.moveTo(xx,belt+2)
      c.lineTo(xx+(xx-x)*.08,belt+h-4)
      c.stroke()
    }
    for(let i=-gear;i<=gear;i++){
      c.save()
      c.translate(x+i*22,belt+h*.5+3)
      c.rotate(Math.PI/4)
      c.fillStyle='#dfbd7c'
      c.fillRect(-6,-6,12,12)
      c.fillStyle='#25304a'
      c.fillRect(-4,-4,8,8)
      c.restore()
    }
    c.restore()
  }
  if(!u.wet&&!u.soil)return
  // Precompute fabric coordinates and grain once per costume. The growing
  // absorption front follows two folds, while preserving the painted values.
  const cut=cuts[u.kind],w=u.wet*.01,s=u.soil*.01
  const top=y-150, width=right-left, height=1024-top
  if(!cut.absorb){
    const grain=cut.absorb=new Float32Array(width*height*4)
    const {sin,cos,abs,hypot}=Math
    for(let row=0,j=0;row<height;row++)for(let col=0;col<width;col++){
      const dy=row-150
      const dx=col+left-x+sin(dy*.035)*3
      const r=sin(dx*2.24+dy*.24)*sin(dy*1.5)+sin(dx*.38+dy*.18)*sin(.28*dy)*2
        +sin(dx*.19-dy*.09)*5+cos(dx*.093+dy*.086)*4
      const fold=abs(dx)-Math.max(3,dy*.19)-sin(dy*.1)*2
      const length=dy<0?dy*1.8:dy*(dx<0?.66:.85)
      const trail=abs(fold+sin(.33*dx+dy*.027)*4)
      grain[j++]=(hypot(fold*1.45,length*.65)+r-20)/130
      grain[j++]=(hypot(dx*1.24,dy+36)+.85*r-16)/95
      grain[j++]=Math.max(0,1-trail/3)*Math.max(0,sin(.23*dy+.1*dx)+r*.05)
      grain[j++]=r/15
    }
  }
  const fabric=c.getImageData(left,top,width,height), data=fabric.data, field=cut.absorb
  const sat=n=>Math.max(0,Math.min(n,1))
  for(let j=0;j<data.length;j+=4){
    const wet=sat((w-field[j])*8)*sat(w*6)
    const soil=sat((s-field[j+1])*7)*sat(s*6)
    if(wet+soil===0)continue
    const shine=wet*field[j+2]*54*(1-soil*.83)
    const edge=wet*(1-wet)*.27
    const value=data[j]*.78+data[j+1]*.22
    const shade=(1-wet*.5-edge+field[j+3]*.072)*(1-soil*.7)
    data[j]=data[j]*shade+wet*6+soil*(value*.21+22)+shine
    data[j+1]=data[j+1]*shade+wet*5+soil*(value*.08+9)+shine
    data[j+2]=data[j+2]*shade*(1-wet*.43)+soil*6+shine*.88
  }
  c.putImageData(fabric,left,top)
}

const buffer=document.createElement('canvas')
buffer.width=512;buffer.height=1024
export function portrait(canvas,u,headOnly=false,gear=u.gear){
  const emotion=u.dead||u.fear>=70?2:mood(u)==='Composed'||mood(u)==='Focused'||mood(u)==='Resting'?0:1
  const key=[u.kind,emotion,headOnly,gear,Math.round(u.wet),Math.round(u.soil),u.dead].join('/')
  if(canvas.dataset.key===key)return
  canvas.dataset.key=key
  const ctx=canvas.getContext('2d'), img=sheets[u.kind]
  ctx.imageSmoothingQuality='high'
  ctx.clearRect(0,0,canvas.width,canvas.height)
  if(headOnly){
    const {eye,cx}=cuts[u.kind]
    const width=u.kind==='knight'?273:302
    ctx.drawImage(img,Math.max(cx-width*.5,0)+512*emotion,Math.max(0,eye-.41*width),width,width,0,0,canvas.width,canvas.height)
  }else{
    const b=buffer.getContext('2d',{willReadFrequently:true})
    b.clearRect(0,0,512,1024)
    b.drawImage(img,512*emotion,0,512,1024,0,0,512,1024)
    if(gear){
      // Leave the jacket and sleeves in place and ease the side seams out
      // from the belt to the upper thighs as the liner gets thicker.
      const {belt,buckle,half,leg}=cuts[u.kind]
      const bottom=Math.min(1024,leg+132)
      for(let row=belt;row<bottom;row++){
        const t=(row-belt)/(bottom-belt)
        const fullness=(gear===2?10:4)*Math.sin(t*Math.PI)**2
        const side=Math.round(half+18*t)
        b.drawImage(img,512*emotion+buckle-side,row,side*2,1,buckle-side-fullness,row,2*(side+fullness),1)
      }
    }
    cloth(b,u,gear)
    ctx.drawImage(buffer,0,0,canvas.width,canvas.height)
  }
  canvas.classList.toggle('dead',u.dead)
}

const paths={
  pause:'<path d="M5 4h5v16H5zm9 0h5v16h-5z" fill="currentColor" stroke="none"/>',
  play:'<path d="M6 3l14 9-14 9z" fill="currentColor"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="M15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.3q-2 1-2 3M12 17v.2"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  fear:'<path fill="currentColor" stroke="none" d="M12 1 21 20 12 16 3 20z"/><path d="M12 8v3m0 2v.2" stroke="#152236"/>',
  wet:'<path fill="currentColor" d="M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2"/><path d="M9 14q-1 3 2 4" stroke="#254460"/>',
  soil:'<path fill="currentColor" stroke="none" d="M4 11q.4-4 5-4 5-1 7 3 5 0 5 4.5 0 5-6 5-3 4-8 0-6 .1-5-5z"/><circle fill="currentColor" cx="4" cy="5" r="1"/><circle fill="currentColor" cx="16" cy="4" r="1.6"/><circle fill="currentColor" cx="21" cy="8" r=".5"/>',
  heart:'<path d="M12 21 3 12C-3 4 7 0 12 7c5-7 15-3 9 5z" fill="currentColor" stroke="none"/>',
  shop:'<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="currentColor" stroke="none"/>',
  bath:'<path d="M2 13h20l-3 6H5z" fill="currentColor"/><path d="M6 10c4-3-3-4 1-7m5 7c4-3-3-4 1-7m4 7c4-3-3-4 1-7M6 20v1m12-1v1"/>',
  swords:'<path d="m2 2 5 1 12 13-3 3L3 7Zm11 18 7-7m-2 5 4 4M2 22l4-4m-2-5 7 7m-6-4 3-3m6-6 4-4 4-1-1 5-4 4M8 19l3-3"/>',
  tower:'<path d="M4 22h16l-2-3-1-9 3-2V2h-4v3h-2V2h-4v3H8V2H4v6l3 2-1 9zM7 10h10M6 19h12M12 13v3"/>',
  focus:'<circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  coin:'<circle cx="12" cy="12" r="10" fill="#c98326" stroke="#ffdb79"/><circle cx="12" cy="12" r="7.4" fill="#ffcb50" stroke="#985617"/><path d="m12 5 4.5 7-4.5 7-4.5-7z" fill="#ae641d" stroke="#fff4a5" stroke-width=".85"/>',
  skull:'<path d="M4 17C-5 0 29-2 20 17l-4 1v3H8v-3z"/><path d="m7 10 3 2m7-2-3 2m-2 5v3"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  minus:'<path d="M4 12h16"/>',
  mood:'<circle cx="12" cy="12" r="10"/><path d="M8 9v.1m8-.1v.1M8 14q4 5 8 0"/>',
  morale:'<path d="M4 22V3m0 1c6-5 10 5 16 0v11c-6 5-10-5-16 0"/>',
  gem:'<path d="m12 1 8 8-8 14L4 9z" stroke="#ffe3a3" stroke-width=".9" fill="#1d83cb"/><path d="M12 1v11L4 9z" fill="#fff" stroke="none"/><path d="M12 12V1l8 8z" fill="#87fffe" stroke="none"/><path d="M12 12v11L4 9z" fill="#36e8ff" stroke="none"/>',
  check:'<path d="m4 12 5 5 11-11"/>',
  repeat:'<path d="M3 4v6h6M4 9a9 9 0 1 1 1 9"/>',
}
export function icon(id){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[id]+'</svg>'
}
