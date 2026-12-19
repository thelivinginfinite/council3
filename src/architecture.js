import * as THREE from 'three';
import { PADS, BATH, SHOP, CORE } from './game.js';

// Architectural pieces are drawn in local coordinates, then baked together.
// Each static structure takes just one lit and one self-lit draw call.
const TAU = 2 * Math.PI;
const stone = 0xb8b4ab, light = 0xede0c3, shade = 0x706f7e, dark = 0x34405a;
const roof = 0x284d87, blue = 0x3c82be, edge = 0x152944;
const brass = 0x99542a, gold = 0xedaa46, sun = 0xffdf88;
const glow = 0x46ebff, white = 0xeaffff, fire = 0xffad47;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const paint = new Map();
const litMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: .78, side: THREE.DoubleSide, map: masonryAtlas()
});
const brightMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true, side: THREE.DoubleSide, toneMapped: false
});

function color(c, exposure = 1) {
  if (!paint.has(c)) paint.set(c, new THREE.Color(c));
  const { r, g, b } = paint.get(c);
  return [r * exposure, g * exposure, b * exposure];
}

// Two small tileable swatches packed vertically. The lower half is chipped
// ashlar, the upper half overlapping glazed tiles. Trim samples white.
function masonryAtlas() {
  const n=512, pixels = new Uint8Array(n*n*4);
  let seed=23;
  const jitter=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
    const tile=y>=256, pitch=tile?16:19;
    const row=Math.floor((y%256)/pitch);
    const u=(x+(row%2)*16)%32;
    const v=(y%256)%pitch;
    const edgeDist=Math.min(u,31-u,v,pitch-v-1);
    const shape=tile
      ? (u<1 || v<2 ? -.27 : .1-v*.009)
      : (edgeDist===0 ? -.19 : (v===1 || u===1 ? .09 : 0));
    const block=Math.floor((x+row%2*16)/32)%16;
    const tone=.87+shape+.075*Math.sin(block*19.74+row*1.83)+jitter()*.115;
    const c=Math.max(0,Math.min(255,255*tone));
    pixels.set([c,c,c,255],4*(x+y*n));
  }
  for(let y=248;y<264;y++)pixels.fill(255,4*(y*n+248),4*(y*n+264));
  const map=new THREE.DataTexture(pixels,n,n);
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.wrapS=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

// Local +z always faces out of a facade. Rotation helpers keep windows and
// ornaments aligned with a tower's individual faces.
class Mason {
  matrix = new THREE.Matrix4();
  layers = [{ pos: [], rgb: [], uv: [] }, { pos: [], rgb: [] }];

  at(x, y, z, angle, draw, scale = 1, tilt = 0, roll = 0) {
    const old = this.matrix;
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, angle, roll, 'YXZ'));
    this.matrix = old.clone().multiply(new THREE.Matrix4().compose(
      V(x, y, z), rot, typeof scale === 'number' ? V(scale, scale, scale) : scale
    ));
    draw();
    this.matrix = old;
  }

  around(n, r, y, draw, offset = 0) {
    for (let i = 0; i < n; ++i) {
      const a = offset + i * TAU / n;
      this.at(r * Math.sin(a), y, r * Math.cos(a), a, () => draw(i));
    }
  }

  pt(x, y, z) { return V(x, y, z).applyMatrix4(this.matrix); }

  tri(a, b, c, aColor, bColor = aColor, cColor = aColor, bright = false) {
    const layer = this.layers[+bright];
    layer.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    layer.rgb.push(...aColor, ...bColor, ...cColor);
    if (!bright) layer.uv.push(.5,.5,.5,.5,.5,.5);
  }

  face(a, b, c, d, lo, hi = lo, bright = false) {
    this.tri(a, b, c, lo, lo, hi, bright);
    this.tri(a, c, d, lo, hi, hi, bright);
  }

  textureLastFace(left, bottom, right, top) {
    const uv=this.layers[0].uv;
    uv.length-=12;
    uv.push(left,bottom,right,bottom,right,top,left,bottom,right,top,left,top);
  }

  // Faceted surface of revolution. Each entry gives height, radius and
  // the material of the strip above it. End with radius zero for a lid.
  turn(sections, n = 12, bright = false, phase = -Math.PI / n) {
    let prev;
    for (let j = 0; j < sections.length; ++j) {
      const [h, r] = sections[j];
      const rim = [];
      for (let i = 0; i < n; ++i) {
        const a = phase + i * TAU / n;
        rim.push(this.pt(r * Math.sin(a), h, r * Math.cos(a)));
      }
      if (j) {
        const [h0, r0, col, topCol = col] = sections[j - 1];
        const tiles = (col===roof || col===0x397cd1 || col===0x168e70 || col===0x064a4b) && h-h0>.18;
        const textured = !bright && r && r0 && (tiles || (col===stone && h-h0>.54));
        const cols = Math.max(1,Math.round(TAU*r0/n/(tiles ? .32 : .49)))/16;
        const rows = Math.min(11,Math.round(Math.hypot(r-r0,h-h0)/(tiles ? .255 : .305)));
        for (let i = 0; i < n; ++i) {
          const k = (i + 1) % n;
          const s = [1, .89, 1.01, .96, .87, 1.05, .99][i % 7];
          const lo = color(col, s * (r === r0 ? .72 : .91));
          const hi = color(topCol, s * 1.08);
          if (r0) this.tri(prev[i], prev[k], rim[k], lo, lo, hi, bright);
          if (r) this.tri(prev[i], rim[k], rim[i], lo, hi, hi, bright);
          if(textured) {
            const left=cols*i, right=cols*(i+1);
            const bottom=tiles ? .532 : .037;
            const top=bottom+rows*(tiles?16:19)/512;
            this.textureLastFace(left,bottom,right,top);
          }
        }
      }
      prev = rim;
    }
  }

  disc(y, r, h, c, n = 12, bright = false) {
    this.turn([[y, r, c], [y + h, r, c], [y + h, 0]], n, bright);
  }

  block(x, y, z, w, h, d, col, bevel = .035, bright = false) {
    const e = Math.min(bevel, w * .18, h * .3, d * .18);
    const ring = (height, inset) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(
      ([i, j]) => this.pt(x+i*(w/2-inset), y+height, z+j*(d/2-inset)));
    const base = ring(-h / 2, 0), lip = ring(h / 2 - e, 0), top = e ? ring(h / 2, e) : lip;
    const dim = color(col, .67), mid = color(col), high = color(col, 1.15);
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      this.face(base[i], base[k], lip[k], lip[i], dim, mid, bright);
      if (!bright && h>1.1 && (col===stone || col===shade)) {
        this.textureLastFace(0,.037,(i%2 ? d : w)/7.84,.037+Math.min(.409,h*.121));
      }
      if (e) this.face(lip[i], lip[k], top[k], top[i], mid, high, bright);
    }
    this.face(...top, high, high, bright);
    this.face(base[3], base[2], base[1], base[0], dim, dim, bright);
  }

  rod(a, b, radius, col, tip = radius, bright = false, n = 6) {
    const axis = V(...b).sub(V(...a));
    const h = axis.length();
    this.at(...a, Math.atan2(axis.x, axis.z), () => {
      this.turn([[0, radius, col], [h, tip, col], [h, 0]], n, bright);
    }, 1, Math.acos(THREE.MathUtils.clamp(axis.y / h, -1, 1)));
  }

  // Flat convex face perpendicular to the facade normal.
  inlay(points, z, col, bright = false) {
    const p = points.map(([x, y]) => this.pt(x, y, z));
    const tint = color(col);
    for (let i = 2; i < p.length; i++) this.tri(p[0], p[i-1], p[i], tint, tint, tint, bright);
  }

  build(name) {
    const group = new THREE.Group();
    group.name = name;
    for (let i = 0; i < 2; ++i) {
      const { pos, rgb } = this.layers[i];
      if (!pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      if (!i) {
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.layers[i].uv,2));
        geo.computeVertexNormals();
      }
      const mesh = new THREE.Mesh(geo, i ? brightMaterial : litMaterial);
      mesh.castShadow = mesh.receiveShadow = !i;
      group.add(mesh);
    }
    if (this.cloth) {
      const banners = this.cloth.build('Pennants');
      const flags = banners.children[0];
      const position = flags.geometry.attributes.position;
      const rest = position.array.slice();
      const weights = this.cloth.weights;
      position.setUsage(THREE.DynamicDrawUsage);
      group.userData.wave = t => {
        for (let i=0;i<weights.length;++i) {
          const amplitude = weights[i];
          const angle = 2.8*t+rest[3*i]*3.7+rest[3*i+2]*.45;
          position.setY(i,rest[3*i+1]+.06*amplitude*Math.sin(angle*.84));
          position.setZ(i,rest[3*i+2]+.21*amplitude*Math.sin(angle));
        }
        position.needsUpdate = true;
      };
      group.add(banners);
    }
    return group;
  }
}

function diamond(m, x, y, z, w, h, col, bright) {
  m.inlay([[x, y - h], [x + w, y], [x, y + h], [x - w, y]], z, col, bright);
}

function lancet(m, w, h, lit) {
  const arch = (b, a, z, c, bright) => {
    const k = w * b / 2;
    m.inlay([[-k, a], [k, a], [k, h * .74], [k * .64, h * .87],
      [0, h - a], [-k * .64, h * .87], [-k, h * .74]], z, c, bright);
  };
  arch(1, 0, 0, light);
  arch(.79, h * .054, .014, edge);
  if (lit) {
    arch(.48, h * .115, .025, lit, true);
    m.block(0, h * .48, .04, w * .64, .05, .045, brass, 0);
  }
  m.block(0, .025, .02, w * 1.1, .09, .15, stone);
}

function pennant(m, h, scale) {
  m.at(0, h, 0, 0, () => {
    m.rod([0, 0, 0], [0, 1.42, 0], .043, gold, .025);
    m.rod([0, 1.42, 0], [0, 1.7, 0], .084, sun, 0);
    const cloth = m.cloth ??= new Mason();
    cloth.weights ??= [];
    cloth.matrix = m.matrix;
    const start = cloth.layers[0].pos.length;
    const p = [[0, 0, .62, 1.35], [-.48, .12, .65, 1.42],
      [-1, -.1, .77, 1.34], [-1.42, -.05, .61, 1.24], [-1.95, .08, .88, .88]];
    const points = p.map(([x, z, lo, hi]) => [0, .09, .91, 1].map(t => m.pt(x, lo + t * (hi - lo), z)));
    for (let i = 1; i < p.length; ++i) {
      for (let j = 0; j < 3; j++) {
        const c = color(j === 1 ? (i === 2 ? roof : blue) : gold);
        cloth.face(points[i][j], points[i-1][j], points[i-1][j+1], points[i][j+1], c);
      }
    }
    cloth.at(-.46, 1.03, .174, 0, () => diamond(cloth, 0, 0, 0, .132, .24, sun));
    const pos = cloth.layers[0].pos;
    const origin = m.pt(0,0,0);
    for(let i=start;i<pos.length;i+=3)cloth.weights.push(Math.hypot(pos[i]-origin.x,pos[i+2]-origin.z)/2);
  }, scale);
}

// Tiered roofs with shaded undersides, bright flashing and radial gold ribs.
function spire(m, r, h, n, height, flag = false) {
  const sections = [[h-.16, r*.95, brass], [h, r*1.21, gold], [h+.1, r*1.21, edge]];
  const steps = [[0, 1.19], [.23,.76], [.55,.39], [1,.045]];
  for (let i = 0; i < 3; ++i) {
    const [a, b] = steps[i];
    const [u, v] = steps[i+1];
    sections.push([h+.1+a*height, r*b, roof, blue], [h+.1+u*height, r*v*.91, edge]);
  }
  m.turn(sections, n);
  m.around(n, 0, h + .11, i => {
    for (let k = 1; k < steps.length; ++k) {
      const [a, b] = steps[k-1], [u,v] = steps[k];
      m.rod([0, a*height, r*b], [0,u*height,r*v], r*.026, i % 2 ? blue : gold, r*.015, false, 4);
    }
  }, Math.PI/n);
  const peak = h + .1 + height;
  m.turn([[peak-.48,r*.14,brass], [peak-.39, r*.153, gold], [peak-.29,r*.125,sun],
    [peak, r*.065,gold], [peak+.37,0]], 8);
  if (flag) pennant(m, peak, Math.min(r,1.14));
}

function watchtower(m, r, h, cap, flag = false) {
  const n = 10;
  m.turn([[-.12,r*1.24,shade], [.37,r*1.22,stone], [.62,r*.98,stone,light],
    [h-1.67,r*.94,shade], [h-1.43,r*1.045,brass], [h-1.32,r*1.065,gold],
    [h-1.23,r*1.065,stone,light], [h-.23,r*1.065,shade], [h,r*1.16,light],
    [h+.02,0]], n);
  m.around(n, r*1.015, h-1.22, i => lancet(m,r*.48,.92, i % 4 ? fire : glow));
  m.around(n, r*.939, .4, i => {
    if (i % 2) {
      m.block(0, (h-1.9)/2, 0, .21, h-1.9, .26, light);
      m.block(0, .48, .04, .37, 1.1, .34, stone);
    } else {
      if(h>3.7) m.at(0,.31,0,0,()=>lancet(m,.29,1.31,null));
      if(h>5.4) m.at(0,1.92,0,0,()=>lancet(m,.33,1.21,fire));
    }
  });
  spire(m,r,h,n,cap,flag);
}

function fortressWall(m, length, height, full = true) {
  const n = Math.round(length / .97), w = length/n;
  m.block(0, height/2-.1, 0, length, height+.2, 1.42, stone, .09);
  m.block(0, .21, 0, length, .6, 1.87, shade, .1);
  m.block(0, .59, 0, length, .24, 1.65, light, .045);
  m.block(0, height-.23, 0, length, .22, 1.75, shade);
  m.block(0, height, 0, length, .24, 1.94, light, .06);
  for (let i = 0; i < n; i++) {
    const x = (i+.5)*w - length/2;
    m.block(x, height+.39, .49, w*.66, .62, .71, stone,.1);
    m.block(x, height+.72, .49, w*.72, .13, .74, light);
    if (i%4===0) {
      m.block(x, height*.49, .8, .63, height, .57, stone);
      if(full || i%8===0) {
        m.block(x, height*.39, 1.074, .58, height*.75, .084, roof);
        diamond(m, x, height*.5, 1.123, .22,.49,sun);
      }
    } else if (full) {
      m.block(x, height-.52,.72,.43,.42,.23,light);
      if(i%4===2)m.at(x,.94,.725,0,()=>lancet(m,.37,1.09,null));
    }
  }
}

function citadel(m) {
  // Coordinates relative to the eastern gate at CORE.
  m.block(-4.37,.66,0,6.52,1.54,8,shade,.18);
  m.block(-4.37,1.48,0,6.51,.21,8.22,light);
  m.at(-5.21,0,-.2,0,()=>watchtower(m,1.8,7.4,4.15,true));
  for(const sign of [-1,1]) {
    m.at(-3.85,0,sign*3.5,0,()=>watchtower(m,1.27,5.22,3.35,true));
    m.at(-6.5,0,sign*3.6,0,()=>watchtower(m,.88,6.35,2.32));
    m.at(-2.43,0,sign*3.82,0,()=>fortressWall(m,3.3,2.75));
    m.at(-1,0,sign*2.91,Math.PI/2,()=>watchtower(m,1.01,3.5,2.04));
    m.at(-1.63,0,sign*1.69,Math.PI/2,()=>{
      m.block(0,1.39,0,.82,2.88,2.89,stone,.09);
      m.block(0,1.52,1.3,.94,3.13,.6,light,.09);
      m.block(0,.3,1.43,1.1,.72,.68,shade);
      m.block(0,1.95,1.62,.64,1.55,.1,roof);
      diamond(m,0,2.08,1.68,.23,.43,sun);
      m.block(0,1.29,1.682,.61,.1,.064,gold);
      m.block(0,.944,1.77,.27,.446,.241,brass);
      m.block(0,.967,1.904,.171,.31,.078,fire,0,true);
      m.block(0,1.182,1.796,.361,.092,.306,gold);
      m.rod([0,2.9,1.64],[0,3.76,1.64],.26,gold,0);
    });
  }
  m.at(-.25,0,0,Math.PI/2,()=>{
    // Recessed gate and voussoirs. The blue-lit grille faces down the lane.
    m.block(0,1.36,-.61,2.85,2.82,.34,edge);
    for(let i=-4;i<=4;i++) {
      m.block(i*.275,1.07,-.39,.119,2.24,.16,brass);
      m.block(i*.275,1.13,-.3,.035,1.94,.03,glow,0,true);
    }
    for(const y of [.42,1.74])m.block(0,y,-.274,2.49,.146,.143,gold);
    diamond(m,0,1.092,-.174,.394,.728,gold);
    diamond(m,0,1.092,-.163,.28,.532,edge);
    diamond(m,0,1.092,-.154,.165,.39,glow,true);
    for(let i=0;i<=10;i++) {
      const a = Math.PI*(i-5)/11;
      m.at(1.37*Math.sin(a),1.19+1.37*Math.cos(a),-.04,0,()=>{
        m.block(0,0,0,.43,i===5?.72:.51,.84,i===5?gold:light);
      },1,0,-a);
    }
  });
  // Floating core cradle. The crystal is a separate animated group.
  m.at(-1.9,0,.2,0,()=>{
    m.turn([[1.31,1.01,stone],[2.13,1.12,shade],[2.74,1.69,shade],[2.88,1.91,gold],[3.01,1.95,light],
      [3.22,1.73,edge],[3.39,1.79,gold],[3.54,1.79,brass],[3.6,1.36,edge],[3.6,0]],12);
    m.turn([[3.62,1.28,0x086bba,glow],[3.62,.28,white],[3.62,0]],24,true);
    m.around(6,1.52,3.53,()=>{
      m.turn([[0,.35,brass],[.12,.37,sun],[.26,.27,light],[.67,.215,gold],[1.31,0]],6);
      diamond(m,0,.49,.247,.138,.35,glow,true);
    },Math.PI/6);
  });
}

function ramparts(m) {
  for(const s of [1,-1]) {
    m.at(-21.3,0,3+s*17.3,Math.PI/2,()=>fortressWall(m,27,2.85,false));
    for(let i=1;i<5;i++) {
      m.at(-21.1,0,3+s*(i*6+4),0,()=>watchtower(m,1.34,3.82,2.35, i===1));
      m.at(-26.1-.52*(i%3),0,3+s*(i*6),0,()=>watchtower(m,1.8,5.4+i%3,3.41));
    }
  }
}

// The residential quarter is visible from the western camera limits. Keep
// silhouettes distinct at a distance and batch the entire district together.
function townhouse(m,variation) {
  const h=[2.18,3.14,1.91,2.62,3.36][variation%5];
  const tiles=[roof,0x276f77,0x754555,0x325488,0x2a476a,0x237082][variation%6];
  const timber=0x624340;
  const plaster=[0xc8976b,0xead1ae,stone,0xa9b7bf][variation%4];
  m.block(0,h/2,0,3.21,h,2.67,plaster,0);
  m.block(0,.25,0,3.37,.48,2.79,shade);
  m.block(0,h,0,3.81,.18,3.21,timber);
  m.block(0,h+.126,0,3.89,.103,3.259,brass,0);
  const crest=h+1.24+variation%3*.233;
  for(const s of [-1,1]){
    m.at(0,0,0,s>0 ? 0 : Math.PI,()=>{
      m.face(m.pt(-1.951,h+.17,1.64),m.pt(1.951,h+.17,1.64),
        m.pt(1.951,crest,0),m.pt(-1.951,crest,0),color(tiles,.79),color(tiles,1.41));
      m.textureLastFace(0,.532,.709,.849);
      m.block(-1.54,h*.5,1.346,.147,h,.149,timber,0);
      m.block(1.54,h*.5,1.346,.147,h,.149,timber,0);
      m.block(0,.836,1.37,.703,1.63,.093,timber,0);
      m.block(0,.832,1.432,.491,1.55,.057,edge,0);
      for(const sign of [-1,1]){
        m.block(sign*.964,h-.682,1.348,.548,.805,.147,timber,0);
        for(const i of [-1,1]) {
          m.block(sign*.964+i*.118,h-.67,1.431,.177,.557,.027,fire,0,true);
        }
        m.block(sign*.964,h-1.117,1.425,.65,.116,.315,light,0);
      }
      m.block(0,1.717,1.45,1.039,.151,.51,brass,0);
    });
    // Gable ends with half-timbering, round attic light and a framed window.
    m.at(s*1.62,0,0,s*Math.PI/2,()=>{
      m.inlay([[-1.613,h+.169],[1.613,h+.169],[0,crest]],0,plaster);
      for(const a of [-1,1])m.rod([a*1.65,h+.17,.298],[0,crest,.298],.071,brass,.063,false,4);
      diamond(m,0,h+.614,.027,.337,.364,timber);
      diamond(m,0,h+.614,.039,.21,.239,fire,true);
      m.block(0,1.18,0,.823,.899,.098,timber,0);
      m.block(0,1.18,.063,.632,.652,.041,variation%3 ? fire : glow,0,true);
      m.block(0,1.18,.084,.093,.743,.075,timber,0);
      m.block(0,.675,.102,1.033,.233,.33,brass,0);
      for(let i=-1;i<=1;i++) {
        const tint=(i+variation)%3 ? 0x67984f : 0xb65872;
        m.at(i*.311,.811,.138,.46*i,()=>m.disc(0,.193,.13,tint,5));
      }
    });
  }
  m.block(0,crest,0,4.03,.153,.176,gold);
  const flue=variation%2 ? 1.126 : -1.126;
  m.block(flue,crest-.104,-.49,.412,1.57,.428,stone,0);
  m.block(flue,crest+.67,-.49,.543,.213,.56,brass);
  if(variation%2===0) {
    // Alternating strips, a scalloped edge and two timber supports.
    for(let i=0;i<7;i++) {
      const x=-1.19+.34*i;
      const cloth=i%2 ? light : (variation%4 ? 0x933d4e : 0x347d83);
      m.face(m.pt(x,1.48,2.229),m.pt(x+.34,1.48,2.229),m.pt(x+.34,1.924,1.366),
        m.pt(x,1.924,1.366),color(cloth),color(cloth,.82));
      m.inlay([[x,1.48],[x,1.326],[x+.17,1.25],[x+.34,1.326],[x+.34,1.48]],2.229,cloth);
    }
    for(const s of [-1,1])m.block(s*1.052,.733,2.184,.073,1.496,.073,timber,0);
  }
}

function streetLamp(m) {
  m.turn([[0,.228,dark],[.26,.214,gold],[.4,.089,dark],[1.64,.058,brass],
    [1.76,.284,gold],[1.82,.25]],6);
  m.turn([[1.814,.177,fire,sun],[2.24,.232]],6,true);
  m.turn([[2.214,.317,gold],[2.286,.312,roof],[2.55,.067,sun],[2.671,0]],6);
}

function innerCourt(m,shadows) {
  // Adjacent strips share an edge so the cobbles never fight the terrain.
  function paving(x0,x1,z0,z1,c) {
    m.face(m.pt(x0,.016,z1),m.pt(x1,.016,z1),m.pt(x1,.016,z0),m.pt(x0,.016,z0),color(c));
    m.textureLastFace(x0/11,.037,x1/11,.459);
  }
  for(let z=-33;z<33;z+=6){
    const lane=z===-3 || z===3;
    paving(-40,-31,z,z+6,lane ? 0x887d73 : shade);
    paving(-31,-28.94,z,z+6,0xac9481);
    paving(-28.94,-22.15,z,z+6,lane ? 0xad9d91 : 0x8e8487);
    for(const x of [-31,-28.94,-24.1])m.block(x,.044,z+3,.12,.076,6,stone,0);
  }
  for(let i=-7;i<=7;i++) {
    if(!i)continue;
    const z=3+i*4.36+Math.sign(i)*.54;
    for(let j=0;j<2;j++){
      const x=-32.57-j*4.042;
      const v=13+(i+7)*5+j*7;
      m.at(x,0,z,j===0 ? Math.PI/2 : (i%2 ? 0 : -Math.PI/2),()=>townhouse(m,v),.91+(v%4)*.03);
      shadows.push([x,z,5.86,6.33]);
    }
  }
  function tree(x,z,size,pink) {
    m.at(x,0,z,0,()=>{
      m.turn([[0,.669,shade],[.276,.722,stone],[.354,.75,light],[.418,.689,0x547443],[.42,0]],8);
      m.turn([[0,.167,0x5c3934],[1.53,.119]],5);
      if(pink) {
        for(const [cx,cy,cz,r] of [[0,2.18,0,1.16],[.617,1.87,.249,.831],[-.743,1.593,-.091,.716]]) {
          m.at(cx,cy,cz,cx,()=>{
            m.turn([[-.77,.071,0x9f3965],[-.47,.782,0xdd638a],[-.07,1,0xe382a7,0xffc0bd],
              [.645,.707,0xffb2bf],[.831,0]],7);
          },r);
        }
      } else {
        for(let i=0;i<3;i++) {
          const h=.683+.754*i;
          m.turn([[h-.148,.198,0x173b43],[h,.853-i*.115,0x1f665b,0x74ad64],
            [h+1.63,0]],7,false,.36*i);
        }
      }
    },size);
    shadows.push([x,z,size*3.62,size*3.22]);
  }
  // The smaller towers sit on a continuous battlement with lamps and trees
  // along the inner boulevard. Leave the centre open for the public fountain.
  for(const sign of [-1,1]){
    m.block(-26.66,1.016,3+sign*16.49,1.54,2.095,20.83,stone,.046);
    m.block(-26.66,2.128,3+sign*16.49,1.866,.249,20.83,light);
    for(let i=0;i<21;i++)m.block(-27.1,2.491,3+sign*(6.55+i),.76,.581,.582,stone);
    for(let i=1;i<=4;i++){
      shadows.push([-26.1-.52*(i%3),3+sign*i*6,6.78,6.58]);
      const z=3+sign*(i*6+2.93);
      tree(-23.506,z,.724+(i%2)*.18,i%2===1);
      tree(-29.388,z,.835+(i%3)*.117,i%3===0);
      for(const x of [-24.156,-29.341]){
        m.at(x,0,z-sign*2.166,0,()=>streetLamp(m),.89);
      }
    }
    tree(-28.921,3+sign*3.086,.927,true);
    tree(-35.141,3+sign*1.737,1.187,false);
    m.at(-31.1,0,3+sign*2.96,0,()=>streetLamp(m));
    m.at(-24.725,0,3+sign*2.806,0,()=>streetLamp(m));
  }
  m.at(-30.027,0,3,0,()=>{
    m.turn([[0,2.21,shade],[.16,2.186,stone],[.282,1.879,brass],[.35,1.822,light],
      [.67,1.961,gold],[.74,1.91,light],[.764,1.674]],16);
    m.turn([[.707,1.683,0x187eaa,glow],[.707,.389]],16,true);
    m.turn([[.59,.796,stone],[1.073,.681,gold],[1.193,.792,roof],[1.296,.603,light],
      [1.603,.347,brass],[1.702,.506,gold],[1.829,.491,edge],[1.829,0]],8);
    m.at(0,2.351,0,0,()=>shard(m,.361,1.399,crystals.core,6));
    m.around(8,.478,.94,()=>{
      m.rod([0,0,0],[0,.329,.395],.054,glow,.045,true,4);
      m.rod([0,.329,.395],[0,.211,.716],.047,glow,.053,true,4);
      m.rod([0,.211,.716],[0,-.253,.889],.048,glow,.076,true,4);
    });
  },.811);
  shadows.push([-30.027,3,5.29,5.29]);
}

function facilitySign(m, shop, accent) {
  m.at(0,2.65,1.48,0,()=>{
    m.at(0,0,0,0,()=>{
      m.turn([[-.22,.77,brass],[-.03,.89,gold],[.04,.86,sun],[.075,.81,edge],[.081,0]],16);
      m.turn([[.094,.766,accent],[.094,.736]],24,true);
    },1,Math.PI/2);
    if (shop) {
      m.block(0,0,.124,1.09,.37,.05,accent,0,true);
      m.block(0,0,.128,.37,1.09,.05,accent,0,true);
      m.block(0,0,.16,.91,.24,.05,white,0,true);
      m.block(0,0,.163,.24,.91,.05,white,0,true);
    } else {
      m.inlay([[-.49,-.13],[-.35,-.366],[-.26,-.419],[.27,-.419],[.36,-.366],[.49,-.13]],.11,accent,true);
      m.block(0,-.052,.162,1.12,.091,.077,white,0,true);
      for(const s of [-1,1])m.block(s*.28,-.45,.142,.081,.136,.057,white,0,true);
      for(const x of [-.245,0,.245]){
        m.rod([x,.098,.15],[x-.056,.228,.15],.038,white,.045,true);
        m.rod([x-.056,.221,.15],[x+.053,.369,.15],.051,white,.045,true);
        m.rod([x+.053,.361,.15],[x,.511,.15],.05,white,.02,true);
      }
    }
  },1,-.76);
}

function facility(m, shop) {
  const accent = shop ? 0x24ff9b : glow;
  const tile = shop ? 0x168e70 : 0x397cd1;
  const fascia = shop ? 0x064a4b : roof;
  m.turn([[-.05,2,shade],[.18,2,stone],[.3,1.84,light],[.33,0]],12);
  for(let i=0;i<3;i++)m.block(0,.057+i*.113,2.125-i*.19,1.4-i*.12,.123,.31,light);
  m.at(0,0,-.21,.0,()=>{
    const n = 8;
    m.turn([[.32,1.68,dark],[.49,1.68,light],[.65,1.58,stone,light],
      [1.99,1.57,brass],[2.1,1.72,gold],[2.16,1.72,edge],[2.19,0]],n);
    m.around(n,1.48,.38,i=>{
      if(i===0){
        m.block(0,.73,0,1.08,1.58,.13,edge);
        for(const s of [-1,1]){
          m.block(s*.262,.68,.076,.466,1.39,.052,fascia);
          m.block(s*.506,.72,.084,.082,1.58,.114,gold);
          m.block(s*.084,.64,.11,.076,.25,.07,sun);
          m.block(s*.701,1,.24,.183,.42,.181,fire,0,true);
          m.block(s*.701,1.24,.24,.22,.094,.22,brass);
        }
      } else {
        for(const s of [-1,1])m.at(s*.24,.39,.004,0,()=>lancet(m,.423,1.11, i%3 ? fire : accent));
        m.block(0,.319,.014,1.07,.126,.25,fascia);
      }
    });
    m.around(n,1.57,.31,()=>{
      m.block(0,.812,0,.19,1.72,.22,brass);
      m.block(0,.217,0,.28,.4,.32,stone);
      m.block(0,1.61,0,.27,.26,.29,gold);
      m.rod([0,1.13,.03],[0,1.87,.45],.083,brass);
    },Math.PI/n);
    if (shop) {
      // Copper and glass apothecary dome.
      m.turn([[2.11,1.74,brass],[2.18,1.97,gold],[2.27,1.98,fascia],
        [2.47,1.59,tile],[2.86,1.51,fascia,tile],[3.25,1.25,tile],
        [3.51,.91,fascia,tile],[3.73,.42,gold],[3.82,.4,brass],[3.87,0]],12);
      m.around(12,0,0,()=>{
        const rim = [[2.28,1.96],[2.49,1.62],[2.87,1.53],[3.26,1.26],[3.52,.93],[3.76,.42]];
        for(let i=1;i<rim.length;i++)m.rod([0,...rim[i-1]],[0,...rim[i]],.04,gold,.037,false,4);
      },Math.PI/12);
      m.turn([[3.82,.34,gold],[3.98,.22,brass],[4.13,.14,gold],[4.58,0]],8);
      for(const x of [-1.28,1.28]){
        m.at(x,0,1.42,0,()=>{
          m.block(0,.35,0,.74,.66,.52,brass);
          m.block(0,.69,0,.8,.09,.58,gold);
          for(let i=-1;i<=1;i++) {
            m.at(.224*i,.74,0,0,()=>{
              m.turn([[0,.085,tile],[.17,.11,accent],[.24,.054,gold],[.31,.05,brass],[.32,0]],6);
            });
          }
        });
      }
    } else {
      // Layered, flared blue eaves and paired brass chimneys.
      m.turn([[2.13,1.64,brass],[2.27,2.08,gold],[2.38,2.02,fascia,tile],[2.91,1.24,edge],
        [3,1.12,brass],[3.22,1.12,gold],[3.31,1.44,tile],[3.72,.78,fascia,tile],
        [4.05,.39,gold],[4.14,.41,edge],[4.14,0]],8);
      m.around(8,0,0,()=>{
        m.rod([0,2.36,2.11],[0,2.959,1.2],.065,gold,.028);
        m.rod([0,3.307,1.47],[0,4.1,.4],.052,gold,.02);
        m.block(0,3.08,1.055,.54,.128,.063,fire,0,true);
      },Math.PI/8);
      for(const x of [-1.24,1.24]){
        m.at(x,2.48,-.36,0,()=>{
          m.turn([[0,.256,brass],[1.01,.216,gold],[1.14,.306,brass],[1.26,.31,dark],[1.26,0]],8);
        });
        m.at(x,0,1.36,0,()=>{
          m.turn([[0,.392,stone],[.54,.444,light],[.61,.452,brass],[.626,.382]],10);
          m.disc(.56,.38,.049,glow,12,true);
        });
      }
    }
  });
  facilitySign(m,shop,accent);
}

function pad(m) {
  m.turn([[-.08,1.39,shade],[.064,1.49,stone],[.203,1.405,light],
    [.224,1.21,brass],[.25,1.096,gold],[.253,1.017,edge],[.25,0]],12);
  m.around(12,1.27,.255,i=>{
    if(i%3===0) {
      m.block(0,0,0,.429,.18,.472,brass);
      m.block(0,.101,0,.308,.057,.341,gold);
      m.block(0,.129,0,.108,.037,.205,sun,0,true);
    } else m.block(0,0,0,.417,.104,.308,stone);
  });
}

function buildMark(m) {
  m.turn([[.26,.941,0xffbf54],[.264,.91]],24,true);
  for (let i = 0; i < 2; i++) m.at(0,.28+i*.012,0,i*Math.PI/2,()=>{
    m.block(0,0,0,.303,.061,1.31,0xfaa433,.021,true);
    m.block(0,.034,0,.21,.023,1.21,0xffeead,0,true);
  });
  m.around(4,.743,.268,()=>m.block(0,0,0,.068,.026,.13,gold,0,true),Math.PI/4);
}

const crystals = {
  core: [0x1361fc,0x00d9ff,0x9affff,white],
  frost: [0x103ad1,0x2eaeff,glow,white],
  bolt: [0x6128b8,0xb440ff,0xee9bff,0xffecff],
  blast: [0x86120a,0xff3c0c,0xffa006,0xffefa4],
};

// Broken facets are deliberately painted on different ramps to suggest
// reflections on a transparent surface without transparency sorting issues.
function shard(m, size, height, palette, n = 6) {
  const p = (i,y,r) => m.pt(Math.sin(i*TAU/n)*r*size,y*height,Math.cos(i*TAU/n)*r*size);
  const tip = p(0,.5,0), base = p(0,-.5,0);
  for(let i=0;i<n;i++) {
    const a = p(i,-.115,.84), b = p(i+1,-.115,.84);
    const c = p(i,.19,1), d = p(i+1,.19,1);
    const low = color(palette[0]), mid = color(palette[1]);
    const high = color(palette[2]), shine = color(palette[3]);
    m.tri(base,b,a,mid,low,i%2 ? high : mid,true);
    m.tri(a,b,d,mid,i%2 ? low : high,mid,true);
    m.tri(a,d,c,i%3===2?low:mid,high,i%2 ? shine : mid,true);
    m.tri(c,d,tip,i%2?high:mid, i%3===0 ? mid : shine,shine,true);
  }
}

function turret(m, type, level) {
  const p = crystals[type];
  const h = 1.32 + (level-1)*.4;
  const c = type==='blast' ? brass : type==='bolt' ? 0x564985 : roof;
  m.turn([[.237,1.04,dark],[.43,1.09,gold],[.504,.93,stone],[.627,.85,c],
    [h-.32,.621,brass],[h-.24,.781,light],[h-.08,.84,gold],[h,.86,dark],[h,0]],8);
  for(let i=1;i<level;++i){
    m.turn([[.4+i*.36,.802,brass],[.46+i*.36,.8,gold],[.54+i*.36,.78,light],[.57+i*.36,.73]],8);
  }
  m.around(4,.73,.47,()=>{
    m.rod([0,0,.126],[0,h-.611,-.068],.166,light,.09);
    m.block(0,.102,.185,.29,.216,.27,gold);
    m.block(0,h-.624,.12,.403,.348,.28,brass);
    diamond(m,0,h-.624,.276,.134,.172,p[2],true);
  });
  m.turn([[h+.006,.704,p[0],p[2]],[h+.006,.118,p[2]],[h+.006,0]],12,true);
  if(type!=='blast'){
    m.around(type==='bolt' ? 3 : 6,.68,h,()=>{
      if(type==='bolt') {
        m.rod([0,0,-.032],[0,.56,.164],.204,gold,.162);
        m.rod([0,.534,.179],[0,1.43,-.123],.166,sun,0);
        m.rod([0,.53,.314],[0,.97,.196],.069,p[2],.027,true);
      } else {
        m.at(0,.406,0,0,()=>shard(m,.184,.95,p,5),1,.361);
      }
    });
  }
  if(level>1) {
    m.around(level===3 ? 4 : 2,.968,h-.52,()=>{
      m.turn([[-.329,.04,brass],[0,.185,gold],[.315,.227,brass],[.408,.221,dark],[.41,0]],6);
      m.at(0,.622,0,0,()=>shard(m,.121,.63,p,5));
    },Math.PI/4);
  }
}

// A separate mount lets the mortar traverse and recoil while the base stays put.
function mortar(m) {
  const p=crystals.blast;
  m.at(0,.04,0,0,()=>{
    m.turn([[0,.617,brass],[.218,.671,gold],[.34,.62,dark],[.79,.562,brass],[.89,.728,gold],
      [1.09,.728,sun],[1.21,.634,brass],[1.21,.483,dark],[.91,.488]],12);
    m.around(6,.586,.619,()=>{
      m.block(0,0,0,.096,.51,.104,fire,0,true);
      m.block(0,.521,.11,.132,.171,.116,brass);
    });
    m.turn([[1.098,.475,p[0],p[2]],[1.098,.298,p[1],p[3]],[1.098,0]],12,true);
  },1,.47);
  for(const s of [-1,1]){
    m.at(s*.676,.33,0,Math.PI/2,()=>{
      m.turn([[0,.302,brass],[.127,.307,gold],[.236,.238,edge],[.239,0]],8);
      m.disc(.244,.143,.007,p[2],8,true);
    },1,s*Math.PI/2);
  }
}

function portalFrame(m) {
  const ash = 0x423645, ember = 0xf14617;
  m.turn([[-.16,2.71,ash],[.174,2.48,0x70515a],[.201,0]],10);
  m.turn([[.211,2.13,ember],[.213,2.012]],16,true);
  m.at(0,1.974,0,0,()=>{
    m.turn([[-.441,2.23,ash],[.59,2.23,brass],[.591,1.893]],20);
    m.turn([[.603,2.046,ember],[.613,1.872]],20,true);
    m.around(20,2.31,0,i=>{
      m.block(0,0,.022,.691,1.32,.677,i%3 ? dark : ash,.117);
      m.block(0,.686,.028,.49,.081,.35,brass);
      m.block(0,.729,.125,.29,.064,.263,ember,0,true);
      if (i%2===0) {
        m.rod([0,.032,.14],[.238,.12,.944],.281,ash,.204);
        m.rod([.238,.12,.944],[.129,.49,1.57],.219,brass,0);
      }
    });
  },1,Math.PI/2-.27);
  for(const s of [-1,1]) {
    m.at(s*2.37,0,.48,s*.13,()=>{
      m.turn([[0,.863,ash],[.32,.945,brass],[.49,.842,dark],[1.91,.539,ash],
        [2.164,.694,brass],[2.363,.651,ash],[2.373,0]],7);
      m.at(0,2.951,0,0,()=>shard(m,.491,1.83,crystals.blast,5),1,.127,-s*.34);
      m.around(7,.541,2.273,()=>{
        m.rod([0,0,0],[0,.861,.159],.206,ash,0);
      });
    });
    m.at(s*1.22,0,1.415,s*.33,()=>{
      m.turn([[0,.397,ash],[1.1,.19,brass],[1.24,.183,gold],[1.28,0]],6);
      m.at(0,1.45,0,0,()=>shard(m,.147,.73,crystals.blast,5));
    });
  }
}

function vortex() {
  // Continuous angular coordinates so the whirlpool has no polar seam.
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { tick: { value: 0 } },
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float tick;
      varying vec2 v;
      void main() {
        float d = length(v);
        float theta = 6.0*d - 1.2*tick + .23*sin(tick+d*4.);
        vec2 a = mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*v;
        float flow = .3*sin(a.x*17.+tick)+.12*cos(26.*a.y+2.*tick);
        float ember = sin(7.*a.x+3.*flow)*cos(7.*a.y+flow*1.53);
        float ring = .5+.5*sin(32.*d+5.*tick+5.*flow);
        vec3 shade = vec3(.03,.001,.026) + vec3(.91,.038,.001)*pow(d,2.5);
        shade += vec3(.48,.076,.013) * max(0., d*ember + .65*d*ring);
        shade += vec3(.85,.52,.07) * smoothstep(.885,1.,d + flow*.13);
        gl_FragColor = vec4(shade,1.);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.948,64),mat);
  mesh.rotation.x=-.27;
  mesh.position.set(0,1.974+.56*Math.sin(.27),.56*Math.cos(.27));
  return mesh;
}

function radialMap(shadow) {
  const size = 64, data = new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r = Math.min(1,Math.hypot((x+.5)/size-.5,(y+.5)/size-.5)*2);
    const a = shadow ? 1-THREE.MathUtils.smoothstep(r,.23,1) : Math.pow(1-r,3);
    data.set([255,255,255,Math.round(255*a)],4*(x+y*size));
  }
  const map = new THREE.DataTexture(data,size,size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function groundShadows(courtShadows) {
  const anchors = [
    ...courtShadows,
    [CORE.x-3, CORE.z, 17, 17],[-21,3,6.52,84],
    [BATH.x,BATH.z,6.5,6.35],[SHOP.x,SHOP.z,6.46,6.4],
    [25,-13,8,7], ...PADS.map(({x,z})=>[x,z,4.5,4.5])
  ];
  const mat = new THREE.MeshBasicMaterial({
    color: 0x17142d, map: radialMap(true), transparent:true, opacity:.64, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1
  });
  const geom = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const shadows = new THREE.InstancedMesh(geom,mat,anchors.length);
  anchors.forEach(([x,z,w,d],i)=>{
    shadows.setMatrixAt(i,new THREE.Matrix4().makeScale(w,1,d).setPosition(x,.028,z));
  });
  shadows.renderOrder = -1;
  return shadows;
}

// The bathhouse vents steam while sparks rise above the two magic beacons.
// Each particle carries an origin, a phase and an effect index.
function atmosphere() {
  const positions=[], seeds=[];
  function plume(x,y,z,count,effect) {
    for (let i=0;i<count;i++) {
      positions.push(x,y,z);
      seeds.push(i/count,effect);
    }
  }
  for(const s of [-1,1])plume(BATH.x+s*1.24,3.74,BATH.z-.57,14,0);
  plume(25,1.7,-13,39,1);
  plume(CORE.x-1.9,3.71,CORE.z+.2,31,2);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,2));
  const mat=new THREE.ShaderMaterial({
    transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
    uniforms:{tick:{value:0}},
    vertexShader:`
      attribute vec2 seed;
      uniform float tick;
      varying vec4 tint;
      void main(){
        bool mist = seed.y < .5;
        float t = fract(seed.x+tick*(mist ? .36 : .45)+position.x*.18);
        float a = 129.*seed.x+position.x+tick;
        float r = mist ? .13+.38*t : 1.6+.56*sin(a);
        vec3 p = position+vec3(r*cos(a)-.57*t,t*(mist ? 2.17 : 4.6),r*sin(a));
        vec3 color = mist ? vec3(.8,.92,1.) : (seed.y>1.5 ? vec3(.3,1.,1.) : vec3(1.,.48,.04));
        tint = vec4(color,4.*t*(1.-t)*(mist ? .087 : .96));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize = (mist ? .62+t : .179+.079*cos(a))*projectionMatrix[1].y*465.;
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        float edge = max(0.,1.-2.*length(gl_PointCoord-.5));
        gl_FragColor = vec4(tint.rgb,tint.a*edge*edge);
        #include <colorspace_fragment>
      }`
  });
  return new THREE.Points(geo,mat);
}

function bake(name, draw) {
  const m = new Mason();
  draw(m);
  return m.build(name);
}

export function buildArchitecture(scene) {
  const hitTargets = [];
  function place(object, {x,z}, type, index = 0) {
    object.position.set(x,0,z);
    scene.add(object);
    if (type) hitTargets.push({ type, index, object });
    return object;
  }
  const haloMap = radialMap(false);
  function lightSprite(parent, hue, size, opacity, x,y,z) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      color:hue, map:haloMap, transparent:true, opacity, blending:THREE.AdditiveBlending,
      depthWrite:false, depthTest:false, toneMapped:false
    }));
    sprite.raycast = () => {};
    sprite.scale.setScalar(size);
    sprite.position.set(x,y,z);
    parent.add(sprite);
    return sprite;
  }

  const wall = bake('Outer ramparts',ramparts);
  const motes = atmosphere();
  const courtShadows=[];
  const town=bake('The inner court',m=>innerCourt(m,courtShadows));
  scene.add(groundShadows(courtShadows),town,wall,motes);
  const city = place(bake('The citadel',citadel), CORE, 'core');
  const beacon = bake('Heart of the city',m=>{
    shard(m,.952,3.5,crystals.core,8);
    m.around(4,1.26,-.22,()=>{
      m.at(0,0,0,0,()=>shard(m,.175,.891,crystals.core,5),1,.24);
    });
  });
  city.add(beacon);
  beacon.position.set(-1.9,5.7,.2);
  const coreAura = lightSprite(beacon,glow,7.6,.82,0,0,0);
  const orbit = bake('Orrery',m=>{
    m.at(0,0,0,0,()=>{
      m.turn([[0,1.62,sun],[.047,1.62,gold],[.047,1.56]],48,true);
      m.turn([[.047,1.74,glow],[.047,1.72]],48,true);
      m.around(6,1.615,0,()=>shard(m,.088,.39,crystals.core,4));
    },1,.44);
  });
  beacon.add(orbit);

  const bath = place(bake('Bathhouse',m=>facility(m,false)),BATH,'bath');
  const shop = place(bake('Apothecary',m=>facility(m,true)),SHOP,'shop');
  lightSprite(shop,0x29ffaa,2.6,.46,0,2.923,1.706);
  lightSprite(bath,glow,2.6,.46,0,2.923,1.706);

  const gate = place(bake('The rift',portalFrame),{x:25,z:-13});
  gate.rotation.y = Math.atan2(-.85,.45);
  const portal = vortex();
  gate.add(portal);
  const flame = lightSprite(gate,0xff4218,8,.48,0,2,.91);

  // Nine possible tower designs. Reuse their geometries across all pads,
  // including after a sale and rebuild or a level restart.
  const platform = bake('Foundation',pad);
  const mark = bake('Build here',buildMark);
  const cache = new Map();
  const sites = PADS.map((pos,i)=>{
    const root = place(platform.clone(),pos,'pad',i);
    const plus = mark.clone();
    const aura = lightSprite(root,0xffad46,2.816,.38,0,.347,0);
    root.add(plus);
    return { root, plus, aura, tower:null, jewel:null, barrel:null, key:'', delay:0, fired:-1 };
  });
  function sync(site, tower) {
    const key = tower ? tower.type + tower.level : '';
    if(site.key===key)return;
    site.key = key;
    site.fired = -1;
    site.delay = 0;
    if(site.tower) {
      site.root.remove(site.tower);
      site.tower = site.jewel = site.barrel = null;
    }
    site.plus.visible = !tower;
    if (!tower) {
      site.aura.material.color.set(0xffad46);
      site.aura.position.y=.347;
      site.aura.scale.setScalar(2.816);
      return;
    }
    const {type,level} = tower;
    if (!cache.has(key)) {
      const model = bake(key,m=>turret(m,type,level));
      if (type !== 'blast') {
        const gem = bake('Focus',m=>shard(m,.439+.059*level,1.59+.09*level,crystals[type]));
        gem.position.y=2.471+.4*(level-1);
        model.add(gem);
      } else {
        const barrel=bake('Barrel',mortar);
        barrel.rotation.y=Math.PI/2;
        model.add(barrel);
      }
      cache.set(key,model);
    }
    site.tower = cache.get(key).clone();
    site.jewel = site.tower.getObjectByName('Focus');
    site.barrel = site.tower.getObjectByName('Barrel');
    site.root.add(site.tower);
    site.aura.material.color.set(crystals[type][1]);
    site.aura.scale.setScalar(4.52);
    site.aura.position.y=2.49+.4*(level-1);
  }

  function update(dt,time,towers) {
    city.userData.wave(time);
    wall.userData.wave(time);
    motes.material.uniforms.tick.value=time;
    beacon.position.y=5.7+.156*Math.sin(time*1.61);
    beacon.rotation.y=time*.47;
    orbit.rotation.y=-time*1.35;
    coreAura.material.opacity=.5+.096*Math.sin(time*1.73);
    portal.material.uniforms.tick.value=time;
    flame.material.opacity=.52+.076*Math.sin(time*3.5);
    sites.forEach((site,i)=>{
      const tower = towers[i];
      sync(site,tower);
      const wave = Math.sin(time*2.6+i);
      if (tower && tower.delay>site.delay) site.fired = time;
      site.delay = tower?.delay ?? 0;
      const pulse = Math.max(0,1-(time-site.fired)*4.2);
      if(site.jewel) {
        site.jewel.rotation.y=time*.926+pulse*.74;
        site.jewel.position.y=site.aura.position.y+.097*wave+.158*pulse;
      }
      if(site.barrel) {
        site.barrel.rotation.y=tower.yaw ?? Math.PI/2;
        site.barrel.position.y=site.aura.position.y-1.17-.21*pulse;
      }
      site.aura.material.opacity=(site.key ? .42 : .32)+.116*wave+.48*pulse;
    });
  }
  return { update, hitTargets };
}
