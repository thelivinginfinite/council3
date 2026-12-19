import * as THREE from 'three'

// Parts are sculpted in joint-local coordinates, then baked into one skin per
// archetype. A crowd shares the same indexed buffers, with independent poses.
const library = new Map()
const sphere = new THREE.SphereGeometry(1, 12, 8)
const small = new THREE.SphereGeometry(1, 8, 5)
const gem = new THREE.OctahedronGeometry(1)
const halo = new THREE.TorusGeometry(.217,.012,5,27)
const cube = new THREE.BoxGeometry(1, 1, 1)
const rod = new THREE.CylinderGeometry(1, 1, 1, 7)
const point = new THREE.ConeGeometry(1, 1, 7)
const up = new THREE.Vector3(0, 1, 0)
const { sin, cos, PI: pi } = Math
const sides = [-1, 1]
const gold = 0xffbc4d, bright = 0xffea9e, brass = 0xa35b1e, ink = 0x18142b
const white = 0xfff6e7, crimson = 0xba1231, steel = 0x91b3d6, cyan = 0x48ffe8
const METAL = 1, GLOW = 2, CLOTH = 3, LINER = 4, TRIM = 5, CAPE = 6, EYE = 7
const BROW = 8, LIP = 9

function workshop() {
  const positions = [], colors = [], indices = [], skin = [], surfaces = [], joints = {}
  const color = new THREE.Color(), temp = new THREE.Vector3(), rotation = new THREE.Quaternion()
  let active
  function joint(name, parent, x, y, z) {
    const p = joints[parent]
    active = joints[name] = {
      index: Object.keys(joints).length, parent, offset: [x, y, z],
      x: x + (p?.x || 0), y: y + (p?.y || 0), z: z + (p?.z || 0),
    }
  }
  function vertex(x, y, z, shade, surface) {
    positions.push(x + active.x, y + active.y, z + active.z)
    skin.push(active.index, 0, 0, 0)
    colors.push(color.r * shade, color.g * shade, color.b * shade)
    surfaces.push(surface)
  }
  function part(geo, c, x, y, z, w, h, d, surface = 0, euler) {
    color.setHex(c)
    const start = positions.length / 3, attr = geo.attributes.position
    if (euler) rotation.setFromEuler(new THREE.Euler(...euler))
    for (let i = 0; i < attr.count; i++) {
      temp.fromBufferAttribute(attr, i)
      const shade = 0.92 + temp.y * 0.19
      temp.set(temp.x * w, temp.y * h, temp.z * d)
      if (euler) temp.applyQuaternion(rotation)
      vertex(x + temp.x, y + temp.y, z + temp.z, shade, surface)
    }
    if (geo.index) for (const i of geo.index.array) indices.push(start + i)
    else for (let i = 0; i < attr.count; i++) indices.push(start + i)
  }
  function line(c, a, b, r, surface = 0, tip = false) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a))
    const len = dir.length()
    const euler = new THREE.Euler().setFromQuaternion(rotation.setFromUnitVectors(up, dir.normalize()))
    part(tip ? point : rod, c, (a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2, r, len, r, surface, euler)
  }
  // Rings of a loft run bottom to top. The shade down each fold is baked
  // into the mesh, so embossed trim stays legible at tactical zoom.
  function loft(c, rows, surface = 0, n = 14, fold = 0) {
    color.setHex(c)
    const start = positions.length / 3
    rows.forEach(([y, w, d, x=0, z=0], j) => {
      for (let i=0; i<n; i++) {
        const a = i*2*pi/n
        const f = 1 + fold*cos(5*a)
        const s = (.76 + .25*j/(rows.length-1) + .06*cos(a)) * (1 + (f-1)*2.8)
        vertex(x + w * sin(a) * f, y, z + d * cos(a) * f, s, surface)
        const p = start+j*n+i, q = start+j*n+(i+1)%n
        if (j) indices.push(p-n, q-n, p, q-n, q, p)
      }
    })
    const end = start + (rows.length-1)*n
    for (let i=1; i<n-1; i++) indices.push(start, start+i+1, start+i, end, end+i, end+i+1)
  }
  function panel(c, rows, surface, n, folds, bend) {
    const start = positions.length / 3
    color.setHex(c)
    rows.forEach(([y, w, z, x=0], j) => {
      for (let i=0; i<=n; i++) {
        const t = i/n * 2 - 1, ripple = cos(t*pi*folds)
        vertex(x+t*w, y+.035*ripple, z + bend*t*t + ripple*.051, .82 + ripple*.15 + .15*j/rows.length, surface)
        const p = start + j*(n+1)+i
        if (i && j) indices.push(p-n-2, p-n-1, p, p-n-2, p, p-1)
      }
    })
  }
  function bake(scale, ally) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    g.setAttribute('surface', new THREE.Uint8BufferAttribute(surfaces, 1))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skin.map((_, i) => i%4 ? 0 : 1), 4))
    g.setIndex(indices)
    g.computeVertexNormals()
    return {g, joints, scale, ally}
  }
  return {joint, use: name => {active = joints[name]}, loft, part, line, panel, bake}
}

function officerHead(kit, kind, accent) {
  const {part, line, loft, joint} = kit
  const knight = kind === 'knight', mage = kind === 'mage', guard = kind === 'guard'
  const skin = mage ? 0xb96545 : knight ? 0xffceb4 : 0xffc899
  const hair = knight ? 0xe3e8ff : mage ? 0x12bdbc : guard ? 0x89331f : 0x171730
  const shadow = knight ? 0x9695b9 : mage ? 0x114276 : guard ? 0x672215 : 0x0f0d23
  const glint = knight ? 0xfffafa : mage ? 0x5cfff2 : 0x383050
  joint('head','spine',0,.87,.02)
  loft(skin, [
    [-.268,.074,.067,0,.113],[-.222,.153,.155,0,.065],[-.115,.226,.21,0,.038],
    [-.021,.237,.235,0,.015],[.132,.242,.215],[.225,.155,.16],[.263,.06,.09],
  ],0,20)
  part(small,skin,0,-.096,.24,.025,.034,.029)
  part(small,mage ? 0x69313b : 0xb34f57,0,-.166,.242,.051,.012,.009,LIP)
  part(small,mage ? 0x2f162f : 0x8f3439,0,-.164,.246,.048,.006,.008,LIP)
  for (const s of sides) {
    const angle=[0,s*.4,0]
    part(small,skin,.227*s,-.054,.014,.042,.065,.032)
    part(small,white,.096*s,-.034,.223,.077,.033,.016,EYE,angle)
    part(small,ink,.091*s,-.034,.237,.032,.036,.012,EYE,angle)
    part(small,mage ? cyan : knight ? 0x8ac1eb : 0xbc7032,.091*s,-.044,.246,.022,.019,.007,EYE,angle)
    part(small,white,.085*s,-.023,.252,.008,.008,.006,GLOW)
    line(ink,[s*.024,-.022,.252],[s*.115,.001,.235],.009)
    line(ink,[s*.109,.001,.235],[s*.167,-.004,.209],.012)
    line(ink,[s*.139,-.006,.221],[s*.188,.014,.198],.016,0,true)
    line(shadow,[s*.035,.028,.248],[s*.137,.057,.207],.01,BROW)
    line(shadow,[s*.137,.057,.207],[s*.181,.046,.177],.011,BROW,true)
    if (!guard) {
      line(gold,[s*.243,-.055,.046],[s*.253,-.148,.046],.009,METAL)
      part(gem,accent,s*.253,-.168,.046,.026,.055,.026,GLOW)
    }
  }
  if (guard) {
    part(sphere,hair,0,.083,-.067,.285,.238,.294)
    part(sphere,0x3464a2,0,.136,-.038,.301,.222,.312,METAL)
    loft(gold,[[.047,.307,.314,0,-.033],[.098,.313,.319,0,-.033]],METAL)
    for(const s of sides) part(gem,steel,s*.25,-.015,.097,.06,.164,.061,METAL)
    part(gem,cyan,0,.09,.295,.044,.081,.029,GLOW)
    joint('hair','head',0,.26,-.175)
    loft(0x51c5f6, [[-.48,.02,.02,0,-.38],[-.19,.09,.106,0,-.34],[.08,.084,.129,0,-.21],[.18,.039,.121,0,-.12],[.21,.014,.02,0,-.047]])
    return
  }
  part(sphere,shadow,0,.057,-.081,.286,.282,.267)
  part(sphere,hair,0,.133,-.049,.288,.231,.302)
  for(const s of sides) {
    const fringe = !mage && !knight && s<0
    loft(hair, [
      [fringe ? -.225 : -.47,.005,.007,.21*s,.192],[-.145,.042,.052,.22*s,.149],
      [-.02,fringe ? .126 : .048,.059,fringe ? -.115 : .223*s,fringe ? .231 : .15],
      [.114,.094,.072,.158*s,.204],[.254,.101,.091,.106*s,.136],[.351,.035,.031,.05*s,.008],
    ],0,14)
    for(let j=0;j<3;j++) {
      const a=j*.7
      loft(j===0 ? glint : hair, [
        [-.206-.086*j,.005,.006,.258*s,.122-a*.13],
        [.021,.031,.045,(.254+.036*sin(a))*s,.118-a*.126],
        [.191,.049,.057,.223*s,.133-a*.14],
        [.308,.047,.052,.144*s,.069-a*.108],[.356,.012,.013,.05*s,-a*.053],
      ],0,8)
    }
  }
  if(knight) {
    line(0xbb706b,[-.074,.078,.241],[-.134,-.136,.2],.004)
    line(0xbb706b,[-.109,-.101,.221],[-.141,-.083,.204],.004)
    for(const s of sides) for(let j=0;j<8;j++){
      const a=j*.285
      part(small,j%2 ? glint : hair,s*.263*cos(a),.175-.045*a,-.028-.291*sin(a),.044,.053,.056)
    }
    for(let i=-2;i<=2;i++) {
      const a=i*.365
      line(gold,[.26*sin(a),.199,.273*cos(a)-.035],[.314*sin(a),i===0 ? .414 : .333,.276*cos(a)-.034],.054,METAL,true)
    }
    part(gem,crimson,0,.266,.252,.038,.068,.03,GLOW)
    joint('hair','head',0,.079,-.138)
    for(let i=-3;i<=3;i++) {
      const s = i/3, h = Math.abs(s)
      loft(i%2 ? hair : glint, [
        [-1.39+h*.43,.007,.01,.31*s+.09,-.63],[-1.25+h*.3,.062,.054,.342*s-.015,-.582],
        [-1.18+h*.27,.081,.065,.351*s-.043,-.56],[-1.084+h*.25,.099,.071,.339*s-.032,-.539],
        [-.951+h*.17,.105,.083,.336*s+.026,-.514],[-.79+h*.12,.103,.086,.311*s+.023,-.475],
        [-.61,.1,.087,.29*s-.01,-.4],[-.434,.105,.088,.237*s-.026,-.338],
        [-.32,.105,.085,.211*s,-.283],[-.08,.086,.068,.161*s,-.14],[.12,.06,.069,.128*s,-.024],
      ],0,10)
    }
  } else if (mage) {
    part(gem,gold,0,.164,.255,.087,.136,.025,METAL)
    part(gem,cyan,0,.165,.275,.048,.082,.026,GLOW)
    joint('hair','head',0,.264,-.181)
    part(sphere,gold,0,.035,-.015,.167,.148,.142,METAL)
    for(let i=-3;i<=3;i++) {
      const s=i/3
      loft(i%3===0 ? glint : i%2 ? hair : 0x147d9c,[
        [-1.631+.241*s,.005,.006,.172*s+.196,-.869],[-1.452+.219*s,.055,.063,.254*s+.138,-.738],
        [-1.32+.211*s,.074,.101,.273*s+.082,-.641],[-1.108+.12*s,.094,.113,.297*s-.028,-.552],
        [-.963+.042*s,.118,.137,.302*s-.085,-.539],[-.771,.116,.151,.286*s-.122,-.528],
        [-.546,.112,.158,.24*s-.091,-.508],[-.354,.113,.163,.229*s-.003,-.475],
        [-.165,.111,.154,.219*s+.027,-.406],[.033,.101,.131,.201*s+.034,-.313],
        [.152,.091,.111,.142*s,-.226],[.214,.045,.066,.091*s,-.146],
      ],0,9)
    }
    for(const s of sides) line(gold,[.1*s,0,.044],[.251*s,.24,-.062],.046,METAL,true)
  } else {
    joint('hair','head',0,-.03,-.264)
    part(sphere,hair,0,0,-.077,.18,.166,.147)
    line(gold,[-.27,-.035,-.088],[.302,.096,-.088],.015,METAL)
    for(let i=0;i<5;i++) part(small,crimson,.201+.062*cos(1.257*i),.068+.061*sin(1.257*i),-.065,.052,.052,.041)
    part(small,bright,.206,.068,-.022,.043,.043,.022,METAL)
  }
}

function uniform(kit, p) {
  const {part, line, loft, joint, use, panel} = kit
  const {knight, mage, guard, aya, coat, trousers, accent, boot} = p
  joint('hips',null,0,1.245,0)
  loft(trousers,[[-.104,.232,.144],[.03,.302,.185],[.16,.255,.161],[.222,.218,.162]],LINER,22)
  // The external duty belt and its buckles change with the fitted liner.
  loft(boot,[[.079,.285,.19],[.154,.272,.184]],LINER)
  loft(gold,[[.084,.289,.193],[.112,.289,.194]],TRIM)
  for (const s of sides) {
    use('hips')
    for(let i=0;i<3;i++) {
      const a=.47+i*.55
      part(cube,gold,sin(a)*.289*s,.116,cos(a)*.195,.041,.069,.027,TRIM,[0,a*s,0])
    }
    part(cube,boot,.281*s,.047,-.034,.078,.164,.135,LINER)
    part(cube,gold,.321*s,.061,-.034,.011,.047,.118,TRIM)
    joint('thigh'+s,'hips',.146*s,0,0)
    loft(trousers,[
      [-.605,.082,.072],[-.549,.113,.114,0,.018],[-.447,.125,.133],
      [-.274,.139,.154],[-.092,.157,.166],[.036,.152,.161],[.078,.135,.132]
    ],CLOTH,18,aya ? .065 : .015)
    joint('shin'+s,'thigh'+s,0,-.572,0)
    if(aya) {
      loft(trousers, [
        [-.56,.143,.142],[-.519,.154,.136],[-.381,.124,.119],[-.157,.126,.134],
        [-.048,.124,.133,0,.022],[.018,.111,.111,0,.016],
      ],CLOTH,20,.048)
    } else {
      loft(boot,[[-.542,.097,.086],[-.407,.085,.084,0,-.018],[-.216,.126,.133,0,-.015],[-.086,.116,.12],[.012,.121,.121]],METAL)
      loft(gold, [[-.034,.128,.138],[.009,.129,.135]],METAL)
      part(gem,mage ? accent : gold,0,-.036,.126,.079,.126,.041,METAL)
      part(gem,boot,0,-.013,.146,.047,.086,.027,METAL)
      line(brass,[0,-.397,.07],[0,-.064,.123],.011,METAL)
    }
    joint('foot'+s,'shin'+s,0,-.525,0)
    part(small,boot,0,-.046,.071,.114,.093,.206,METAL)
    part(small,ink,0,-.11,.072,.116,.043,.207)
    if(!aya) part(gem,brass,0,-.06,.222,.101,.066,.073,METAL)
  }
  joint('spine','hips',0,.251,0)
  const fabric = aya ? 0xf6dbb9 : coat
  loft(fabric,[
    [-.13,.241,.179],[.01,.208,.135],[.131,.223,.157],
    [.307,.289,.218,0,.037],[.411,.315,.192,0,.014],[.487,.285,.154],[.547,.131,.118]
  ],guard ? METAL : 0,24,aya ? .031 : 0)
  if (!guard) {
    loft(aya ? fabric : ink,[[.492,.156,.135],[.653,.143,.14]],0,18,aya ? .04 : 0)
    if(!aya) loft(gold,[[.612,.147,.142],[.643,.148,.145]],METAL)
    if (knight) {
      loft(white,[[-.005,.102,.021,0,.135],[.135,.117,.032,0,.155],[.299,.144,.055,0,.222],[.409,.161,.049,0,.169],[.506,.094,.029,0,.136]])
      for (const s of sides) {
        line(gold,[s*.11,.014,.123],[s*.149,.305,.229],.011,METAL)
        line(gold,[s*.149,.305,.229],[s*.108,.506,.134],.014,METAL)
      }
      for(let i=0;i<3;i++) {
        part(cube,i===0 ? crimson : i===1 ? steel : white,.145+i*.043,.405,.191-i*.014,.041,.088,.038)
        part(gem,gold,.145+i*.043,.337,.222-i*.014,.038,.059,.028,METAL)
      }
      const sash = [[-.29,.374,.11],[-.202,.311,.204],[-.122,.24,.248],[.018,.158,.214],[.152,.075,.143],[.229,.021,.074]]
      for(let i=1; i<sash.length; i++) {
        line(crimson,sash[i-1],sash[i],.033)
        part(small,crimson,...sash[i],.033,.033,.033)
      }
      part(gem,gold,-.112,.233,.271,.057,.07,.028,METAL)
      part(gem,white,-.112,.233,.299,.034,.047,.014,METAL)
    }
    if (mage) {
      for(const s of sides) {
        line(gold,[s*.198,.421,.161],[s*.076,.321,.253],.018,METAL)
        line(gold,[s*.076,.321,.253],[0,.177,.206],.017,METAL)
        line(0xa86ff4,[s*.123,.06,.139],[s*.189,.337,.199],.042)
      }
      part(gem,cyan,0,.293,.265,.048,.094,.026,GLOW)
    }
    if(aya) for(let i=-4;i<=4;i++) {
      const x=i*.048
      line(0xd3b697,[x,.475,.171-x*x*.96],[x,.307,.255-x*x*1.42],.003)
      line(0xd3b697,[x,.307,.255-x*x*1.42],[.82*x,.132,.157-x*x*1.56],.003)
    }
    if(!aya) {
      line(gold,[0,.521,.159],[-.277,.445,.129],.031,METAL)
      line(gold,[0,.521,.159],[.277,.445,.129],.031,METAL)
      const ornament = mage ? gem : small
      part(ornament,gold,0,.496,.174,.094,.104,.038,METAL)
      part(ornament,accent,0,.496,.21,.054,.071,.03,GLOW)
    }
  } else {
    loft(steel,[[.425,.323,.204],[.51,.231,.165],[.602,.163,.141]],METAL)
    part(gem,gold,0,.293,.265,.115,.167,.032,METAL)
    part(gem,accent,0,.326,.278,.073,.099,.037,GLOW)
  }
  loft(aya ? 0x523431 : ink,[[-.101,.266,.192],[.014,.222,.153]],METAL)
  loft(knight||aya ? crimson : coat,[[.015,.245,.166],[.083,.236,.157]],0)
  part(cube,gold,0,-.045,.187,.143,.105,.038,METAL)
  part(cube,ink,0,-.045,.217,.098,.068,.026)
  part(gem,bright,0,-.045,.237,.027,.036,.011,METAL)
  if(knight||mage) {
    for(const s of sides) {
      use('hips')
      part(gem,coat,.282*s,-.063,.034,.125,.327,.153)
      part(gem,gold,.342*s,-.054,.136,.045,.159,.041,METAL)
    }
  }
  joint('cape','spine',0,.441,-.132)
  if(aya) {
    panel(0xb20f2f,[[-.861,.072,-.45,.572],[-.632,.087,-.291,.378],[-.492,.104,-.131,.154],[-.365,.095,0,.126]],CAPE,8,1,.05)
    panel(0xe93432,[[-1.121,.081,-.422,-.307],[-.754,.09,-.277,-.026],[-.473,.106,-.123,-.024],[-.347,.091,0,.097]],CAPE,8,1,.05)
    // A dark lacquered scabbard worn across the lower back.
    use('hips')
    line(ink,[.319,.083,.181],[.361,-.693,-.991],.051)
    line(gold,[.36,-.677,-.964],[.362,-.701,-1.005],.056,METAL)
    line(0x651a1b,[.319,.083,.181],[.308,.281,.482],.038)
    line(gold,[.319,.084,.186],[.318,.11,.215],.104,METAL)
  } else if(mage) {
    for(const s of sides) {
      panel(0x5f31bb,[[-1.782,.038,-.648,.766*s],[-1.578,.166,-.581,.617*s],[-.918,.231,-.275,.373*s],[-.307,.204,-.119,.219*s],[.036,.183,.014,.176*s]],CAPE,13,1.5,.083)
      panel(gold,[[-1.621,.141,-.617,.652*s],[-1.56,.169,-.586,.618*s]],METAL,13,1.5,.083)
      part(gem,cyan,.531*s,-1.364,-.562,.086,.173,.037,GLOW)
    }
  } else {
    const length=guard ? .985 : 1.754
    const hem = guard ? .478 : .693
    panel(guard ? 0x174d94 : crimson,[
      [-length,hem,-.678],[-length*.82,hem*.951,-.554],[-length*.58,hem*.828,-.381],
      [-length*.32,hem*.721,-.242],[-.097,.36,-.12],[.038,.28,-.045]
    ],CAPE,34,4,.307)
    panel(gold,[[-length+.054,hem*.992,-.663],[-length+.088,hem*.986,-.648]],METAL,34,4,.307)
    if(knight) {
      for(const s of sides) {
        panel(ink,[[-1.681,.116,-.563,s*.557],[-1.129,.141,-.398,s*.438],[-.744,.128,-.301,s*.386],[-.241,.12,-.132,s*.281],[.054,.115,-.041,s*.216]],CAPE,12,2,.094)
        line(gold,[s*.48,-.862,-.224],[s*.667,-1.67,-.385],.017,METAL)
      }
      line(white,[-.376,-.115,.073],[-.618,-1.681,-.401],.096)
      for(let i=0;i<18;i++) {
        const t=i/17
        part(small,white,-.368-.253*t,-.086-1.592*t,.059-.458*t,.112,.124,.118)
        if(i%3===0) part(gem,ink,-.444-.253*t,-.112-1.59*t,.139-.458*t,.034,.062,.027)
      }
      use('spine')
      for(let i=0;i<13;i++) {
        const a=i*.345
        part(small,white,-.31+.13*cos(a),.449+sin(a*2)*.037,.157*sin(a),.128,.118,.121)
      }
    }
  }
}

function weapon(kit, p) {
  const {part, line, loft, joint} = kit
  const {mage, knight, aya, guard} = p
  if(guard || knight) {
    line(0x6d3524,[0,-.293,0],[0,.213,0],.042)
    line(gold,[-.225,.162,0],[.225,.162,0],.037,METAL)
    part(gem,gold,0,-.245,0,.073,.104,.07,METAL)
    part(gem,bright,0,.191,0,.146,.131,.081,METAL)
    part(gem,knight ? crimson : cyan,0,.188,.063,.058,.067,.041,GLOW)
    const len=guard ? 1.173 : 1.728
    loft(0xcce7ff,[[.209,.071,.036],[.302,.133,.05],[.525,.078,.041],[len-.281,.079,.036],[len,.002,.002,.062]],METAL,4)
    line(white,[.125,.311,0],[.076,.504,0],.013,GLOW)
    line(white,[.076,.504,0],[.061,len-.013,0],.012,GLOW)
    if(knight) {
      line(gold,[0,.266,.051],[0,.87,.04],.019,METAL,true)
      for(const s of sides) {
        line(gold,[s*.183,.163,0],[.309*s,.371,0],.053,METAL,true)
        line(gold,[s*.216,.149,0],[s*.152,-.139,0],.023,METAL)
        line(gold,[s*.152,-.139,0],[0,-.226,0],.021,METAL)
      }
    }
  } else {
    line(0x422438,[0,-1.036,0],[0,1.456,0],.047)
    for (const y of [-1.022,-.871,-.319,-.282,.226,.291,.782,.813,1.08,1.153,1.24,1.331,1.388]) {
      line(gold,[0,y,0],[0,y+.032,0],.054,METAL)
    }
    line(brass,[0,-1.019,0],[0,-1.191,0],.076,METAL,true)
    if (aya) {
      loft(steel, [[1.341,.048,.048],[1.52,.056,.041],[1.824,.091,.04,-.017],[2.087,.101,.039,-.081],[2.227,.082,.021,-.159],[2.394,.004,.002,-.318]],METAL,6)
      line(white,[.053,1.454,0],[.068,1.827,0],.013,GLOW)
      line(white,[.068,1.827,0],[.014,2.088,0],.013,GLOW)
      line(white,[.014,2.088,0],[-.087,2.223,0],.013,GLOW)
      line(white,[-.087,2.223,0],[-.318,2.394,0],.014,GLOW)
      for(let i=0;i<3;i++) {
        line(crimson,[0,1.319,0],[.209+i*.044,.711+i*.089,-.201],.053,0,true)
      }
    } else {
      part(gem,gold,0,1.326,0,.162,.262,.136,METAL)
      for(const s of sides) {
        line(gold,[0,1.32,0],[.274*s,1.644,0],.058,METAL)
        line(bright,[.274*s,1.644,0],[.241*s,2.058,0],.064,METAL,true)
        line(gold,[.274*s,1.644,0],[.439*s,1.811,0],.063,METAL,true)
        part(gem,cyan,.291*s,1.65,.042,.064,.108,.069,GLOW)
      }
      joint('orbit','hand-1',0,1.78,0)
      part(gem,cyan,0,0,0,.144,.286,.135,GLOW)
      part(halo,bright,0,0,0,1.31,.823,.948,GLOW,[.846,.083,.232])
      part(halo,0x8f70ff,0,0,0,1.21,1.201,.9,GLOW,[.066,.364,-.57])
    }
  }
}

function officer(kind) {
  const kit=workshop()
  const {part, line, loft, joint} = kit
  const knight=kind==='knight', guard=kind==='guard', mage=kind==='mage', aya=kind==='samurai'
  const coat = knight ? ink : mage ? 0x371782 : guard ? 0x3268a9 : 0xf6dbb9
  const trousers = knight ? white : mage ? 0xdacafc : guard ? 0xa3bfd4 : 0x646140
  const accent = knight ? 0xef2039 : mage ? cyan : guard ? 0x2de0ff : crimson
  const boot = mage ? 0x2e194f : guard ? 0x283558 : 0x241725
  const p={knight, guard, mage, aya, coat, trousers, accent, boot}
  uniform(kit,p)
  officerHead(kit,kind,accent)
  for (const s of sides) {
    joint('arm'+s,'spine',s*.346,.439,0)
    loft(coat,[[-.428,.111,.11],[-.316,.109,.11],[-.184,.128,.126],[-.042,.132,.129],[.068,.089,.093]],0,14,aya ? .074 : 0)
    if (!aya || s===1) {
      const plate = knight ? gold : mage ? 0x783aca : guard ? steel : 0x563139
      loft(plate,[[-.126,.168,.169],[-.044,.193,.214],[.068,.161,.183],[.131,.094,.098]],METAL)
      loft(gold,[[-.113,.174,.18],[-.068,.193,.215]],METAL)
      if(knight) {
        for(let j=0;j<9;j++) {
          const a=j*pi/8
          line(j%2 ? gold : bright,[s*.167*sin(a),-.087,.169*cos(a)],[s*.183*sin(a),-.274,.183*cos(a)],.026,METAL)
        }
      } else if(mage) {
        line(gold,[.056*s,.038,0],[.212*s,.299,-.048],.116,METAL,true)
        part(gem,cyan,.092*s,.007,.168,.071,.096,.063,GLOW)
      } else if(aya) {
        for(let j=0;j<3;j++) part(cube,j===1 ? crimson : ink,.129*s,-.12-.074*j,0,.093,.069,.309,METAL)
      }
    }
    joint('elbow'+s,'arm'+s,0,-.407,0)
    const glove = aya ? 0x562e2d : knight ? white : boot
    part(small,coat,0,-.016,0,.124,.131,.129)
    loft(aya ? 0xf7bf97 : boot,[[-.328,.077,.072],[-.126,.116,.116],[.021,.097,.099]],aya ? 0 : METAL)
    if (aya) loft(coat,[[-.126,.129,.128],[-.085,.141,.15],[.024,.117,.133]])
    else {
      loft(gold,[[-.125,.123,.123],[-.081,.121,.121]],METAL)
      part(gem,gold,0,-.203,.083,.056,.125,.036,METAL)
    }
    loft(gold,[[-.323,.092,.088],[-.281,.096,.091]],METAL)
    part(small,glove,0,-.377,0,.097,.126,.107)
    joint('hand'+s,'elbow'+s,0,-.377,0)
    if(s<0) weapon(kit,p)
    else if(guard) {
      part(gem,gold,.095,0,.109,.152,.563,.383,METAL)
      part(gem,coat,.128,0,.109,.152,.506,.344,METAL)
      part(gem,bright,.216,0,.109,.103,.239,.119,METAL)
    } else if(mage) {
      part(gem,cyan,0,.211,.197,.116,.156,.119,GLOW)
    }
  }
  return kit.bake(guard ? .679 : 1,true)
}

function goblin(kind) {
  const kit = workshop()
  const {part, line, joint, loft, use, panel} = kit
  const boss=kind==='boss', archer=kind==='archer', heavy=boss||kind==='brute'
  const skin=boss ? 0x72ab58 : archer ? 0x71b079 : heavy ? 0x84ad34 : 0x91c83d
  const face=boss ? 0x90c973 : archer ? 0x8bce7c : heavy ? 0x9fc24b : 0xaad544
  const cloth=archer ? 0x6a226c : boss ? 0xca0e37 : 0xca2715
  const metal=boss ? gold : 0x805140, plate=boss ? 0x43273d : 0x443444
  const fire=boss ? 0xff4516 : 0xffb225
  const w=heavy ? 1.18 : 1
  joint('hips',null,0,.565,0)
  part(small,plate,0,.011,0,.279*w,.159,.195)
  loft(cloth,[[-.119,.298*w,.231],[.104,.243*w,.21]],0,12,.086)
  loft(0x43251d,[[0,.28*w,.231],[.097,.253*w,.219]],0,10)
  part(cube,metal,0,.06,.23,.136,.102,.031,METAL)
  for(const s of sides) {
    joint('thigh'+s,'hips',.147*s*w,0,0)
    part(small,skin,0,-.136,0,.117*w,.182,.119)
    joint('shin'+s,'thigh'+s,0,-.247,0)
    part(small,plate,0,-.103,0,.116*w,.156,.124)
    loft(metal,[[-.106,.126*w,.132],[-.052,.129*w,.132]],METAL,8)
    joint('foot'+s,'shin'+s,0,-.213,0)
    part(small,0x352027,0,-.023,.058,.138*w,.093,.189)
  }
  joint('spine','hips',0,.092,0)
  loft(heavy ? plate : skin,[[-.01,.226*w,.176],[.195,.331*w,.229],[.312,.32*w,.204],[.415,.182*w,.14]],heavy ? METAL : 0,10)
  line(0x5b3224,[-.193,.008,.136],[.218,.345,.16],.074)
  if(heavy) {
    part(gem,metal,0,.183,.198,.203,.202,.09,METAL)
    part(gem,fire,0,.195,.258,.062,.123,.048,GLOW)
  }
  loft(cloth,[[.301,.273,.224],[.379,.258,.213],[.428,.199,.197]],0,10,.079)
  joint('cape','spine',0,.354,-.154)
  if (boss) {
    panel(cloth,[[-.934,.544,-.457],[-.32,.426,-.236],[.047,.273,0]],0,16,3,.15)
    panel(gold,[[-.901,.542,-.461],[-.872,.536,-.454]],METAL,16,3,.15)
  } else if (archer) {
    line(0x703923,[-.132,-.386,-.08],[.332,.068,-.099],.124)
    for(let i=0;i<3;i++) line(white,[.243,.02,-.049*i],[.443,.156+i*.032,-.059*i],.031)
  } else {
    line(cloth,[0,0,0],[.335,-.157,-.572],.107,0,true)
  }
  joint('head','spine',0,.631,.142)
  part(small,skin,0,0,0,.344,.307,.301)
  part(small,face,0,-.162,.112,.282,.184,.241)
  part(small,0x33142b,0,-.212,.297,.212,.064,.062)
  part(small,face,0,-.271,.22,.192,.071,.118)
  for(const s of sides) {
    line(skin,[.24*s,-.014,0],[.683*s,.207,-.099],.131,0,true)
    line(0xd89154,[.307*s,.018,.066],[.567*s,.151,-.012],.06,0,true)
    line(0xffffbb,[.147*s,-.25,.332],[.169*s,-.095,.342],.041,0,true)
    const angle=[0,.417*s,.286*s]
    part(small,ink,.144*s,-.031,.258,.133,.084,.041,0,angle)
    part(small,fire,.137*s,-.039,.287,.093,.046,.028,GLOW,angle)
    part(small,0x253117,.139*s,.029,.256,.161,.043,.066,0,[0,.41*s,.462*s])
  }
  line(skin,[0,.008,.252],[0,-.166,.453],.091,0,true)
  if(archer) {
    part(small,cloth,0,.07,-.109,.371,.347,.349)
    loft(0x912857,[[.043,.333,.301],[.161,.365,.296],[.302,.281,.278]],0,10)
  } else if (heavy) {
    loft(plate,[[.043,.377,.352],[.18,.349,.311],[.299,.257,.248],[.357,.081,.097]],METAL,12)
    loft(metal,[[.046,.388,.356],[.114,.381,.333]],METAL,12)
    for (const s of sides) {
      line(0xffdb94,[.222*s,.149,-.05],[.399*s,.328,-.047],.105,0)
      line(0xffedcc,[.396*s,.293,-.047],[.411*s,.535,-.034],.104,0,true)
    }
    part(gem,metal,0,.133,.312,.102,.197,.082,METAL)
    if(boss) {
      for(let i=-2;i<=2;i++) line(gold,[i*.136,.166,.099],[i*.159,.605-Math.abs(i)*.058,.07],.111,METAL,true)
      part(gem,fire,0,.13,.372,.052,.114,.04,GLOW)
    }
  } else {
    loft(cloth,[[.056,.346,.305],[.155,.325,.286]],0,10)
    for(let i=-1;i<=1;i++) line(0x522538,[0,.202,.137*i],[0,.393+.057*i,.173*i-.109],.111,0,true)
  }
  for(const s of sides) {
    joint('arm'+s,'spine',.315*s*w,.313,0)
    part(small,skin,0,-.151,0,.126*w,.212,.126*w)
    if(heavy || s===1) {
      part(small,plate,0,-.036,0,.169*w,.146,.163*w,METAL)
      loft(metal,[[-.118,.149*w,.154*w],[-.053,.176*w,.168*w]],METAL,8)
      if(heavy) for(let i=-1;i<=1;i++) line(0xffefc7,[s*.056,.016,i*.094],[s*.16,.21+.046*i,i*.132],.055,0,true)
    }
    joint('elbow'+s,'arm'+s,0,-.298,0)
    part(small,skin,0,-.114,0,.109*w,.154,.114*w)
    loft(plate,[[-.257,.102*w,.102*w],[-.168,.131*w,.119*w],[-.104,.121*w,.128*w]],0,8)
    part(small,face,0,-.296,0,.111*w,.122,.112*w)
    joint('hand'+s,'elbow'+s,0,-.291,0)
  }
  use('hand-1')
  if (archer) {
    for(const s of sides) {
      line(0x6b391a,[0,0,0],[0,s*.361,-.118],.043)
      line(gold,[0,s*.357,-.116],[0,s*.556,-.361],.039,METAL,true)
      line(white,[0,s*.542,-.345],[0,0,-.473],.008)
    }
    line(0xd69159,[0,.041,-.492],[0,.041,.39],.017)
    line(fire,[0,.041,.391],[0,.041,.537],.046,GLOW,true)
  } else if (heavy) {
    line(0x793f23,[0,-.326,0],[0,.929,0],.066)
    for(const s of sides) {
      part(gem,steel,.203*s,.753,0,.256,.31,.122,METAL)
      part(gem,plate,.163*s,.753,.013,.198,.243,.148,METAL)
      line(boss ? fire : steel,[.345*s,.794,0],[.437*s,1.084,0],.094,boss ? GLOW : METAL,true)
      line(boss ? fire : steel,[.345*s,.794,0],[.461*s,.428,0],.094,boss ? GLOW : METAL,true)
    }
    part(gem,metal,0,.752,0,.164,.289,.18,METAL)
  } else {
    line(0x773e1a,[0,-.157,0],[0,.229,0],.042)
    line(brass,[-.133,.132,0],[.133,.132,0],.038,METAL)
    loft(steel, [[.123,.064,.034],[.54,.153,.036],[.591,.088,.031,-.053],[.666,.142,.032,-.03],[.879,.001,.002,-.237]],METAL,4)
  }
  return kit.bake(boss ? 1.841 : heavy ? 1.27 : .91,false)
}

// The fabric coordinates live in bind space. Pigment and water consequently
// stick to the moving panels and legs while the specular response follows light.
function outfit(ally, condition, motion, battle) {
  const mat = new THREE.MeshPhongMaterial({
    vertexColors: true, side: THREE.DoubleSide, specular: 0xa0afca, shininess: 31,
  })
  mat.customProgramCacheKey = () => ally ? 'officers' : 'horde'
  mat.onBeforeCompile = shader => {
    shader.uniforms.condition = {value:condition}
    shader.uniforms.motion = {value:motion}
    shader.uniforms.battle = {value:battle}
    const fields = `
      varying float vSurface;
      varying vec3 vFabric;
      uniform vec3 condition; // wet, soil, liner
      uniform vec4 motion;    // blink, time, casting, fear
      uniform vec4 battle;    // recoil, chill, stun, shield
    `
    // Each vertex is rigidly assigned to one bone. Sample its matrix once
    // instead of fetching and blending four matrices per vertex.
    shader.vertexShader = fields + 'attribute float surface;\n' + shader.vertexShader
      .replace('#include <skinbase_vertex>', `
        mat4 joint = bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix;
      `)
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(joint) * objectNormal;')
      .replace('#include <skinning_vertex>', 'transformed = (joint * vec4(transformed, 1.)).xyz;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vSurface = surface;
        vFabric = position;
        if(surface == 7.0) {
          transformed.y = mix(position.y + (position.y-2.334)*motion.w*.41, 2.334, motion.x);
        } else if(surface == 8.0) {
          transformed.y += motion.w*(.072-.386*abs(position.x));
        } else if(surface == 9.0) {
          transformed.y += motion.w*(position.y-2.201)*2.;
        }
        if(surface >= 3.0 && surface <= 5.0) {
          float fit = condition.z * smoothstep(.86,1.28,position.y);
          transformed.xz *= 1.0 + .066*fit;
          transformed.y += .022*fit;
        }
      `)
    shader.fragmentShader = fields + shader.fragmentShader
      .replace('#include <specularmap_fragment>', `
        #include <specularmap_fragment>
        float glossy = 0.;
        float inked = 0.;
        float lightEdge = 0.;
        specularStrength *= (abs(vSurface-1.) < .5 ? .42 : .041);
        if(abs(vSurface-2.) < .5) {
          totalEmissiveRadiance += diffuseColor.rgb * (1.85 + motion.z * 3.);
        }
        ${ally ? `
        if(abs(vSurface-5.) < .5 && condition.z > .5) {
          diffuseColor.rgb = condition.z < 1.5 ? vec3(.03,.64,.75) : vec3(.52,.13,.95);
          totalEmissiveRadiance += diffuseColor.rgb * .59;
        }
        if((abs(vSurface-3.5) < .9 || abs(vSurface-6.) < .5) && condition.x + condition.y > 0.) {
          bool cape = vSurface > 5.5;
          float x = vFabric.x * (cape ? .53 : 1.);
          float y = vFabric.y;
          float z = vFabric.z;
          float grain = sin(63.*x+32.*y) * cos(76.*y+37.*z) + .41*sin(207.*y+178.*z+163.*x);
          float rivulets = sin(127.*x+5.*y+17.*z) + .58*sin(249.*x-8.*y+21.*z);
          float trail = abs(x+.023*sin(14.*y)) * 1.63 + (1.29-y)*.76 + .048*grain + .092*rivulets;
          float dye = length(vec2(x * 2.2,(y-1.12)*1.47)) + .044*grain + .045*sin(27.*x - 29.*y) + .098*z;
          float top = 1.-smoothstep(1.24,1.35,y+.018*grain);
          float damp = 1.-smoothstep(-.035,.04,trail - .986*condition.x);
          glossy = damp * top * smoothstep(0.,.13,condition.x);
          inked = (1.-smoothstep(-.027,.06,dye-.692*condition.y))*top*smoothstep(0.,.16,condition.y);
          diffuseColor.rgb *= mix(vec3(1.),vec3(.195,.277,.376),glossy);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.118,.044,.011)*(.69+.18*grain),inked*.952);
          glossy *= (1.-inked*.68);
          specularStrength += glossy * (.554+.21*rivulets);
          lightEdge = glossy*smoothstep(.83,1.42,rivulets+.19*sin(17.*y+motion.y*6.));
        }
        ` : ''}
      `)
      .replace('#include <opaque_fragment>',`
        float rim = 1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.);
        vec3 sky = vec3(.56,.79,1.);
        outgoingLight += sky * (rim*rim*rim*(.084+glossy*.32) + .21*lightEdge);
        outgoingLight += diffuseColor.rgb * .075;
        outgoingLight = mix(outgoingLight, outgoingLight*vec3(.22,.78,1.) +
          vec3(.035,.254,.50)*(.46 + rim), battle.y);
        outgoingLight += vec3(.92,.48,.065) * (battle.z*.36 + battle.w*rim*rim*.75);
        outgoingLight += vec3(.82,.162,.063) * battle.x;
        #include <opaque_fragment>
      `)
  }
  return mat
}

let nextPhase = 0

export function createActor(kind) {
  if (!library.has(kind)) {
    const friendly = ['knight','samurai','mage','guard'].includes(kind)
    library.set(kind, friendly ? officer(kind) : goblin(kind))
  }
  const {g,joints,scale,ally} = library.get(kind)
  const root = new THREE.Group()
  root.name = kind
  const condition = new THREE.Vector3(), motion = new THREE.Vector4()
  const battle = new THREE.Vector4()
  const suit = outfit(ally,condition,motion,battle)
  const model = new THREE.SkinnedMesh(g,suit)
  model.name = kind+'-skin'
  model.castShadow = model.receiveShadow = true
  const rig = {}
  for(const [name,def] of Object.entries(joints)) {
    const bone = new THREE.Bone()
    bone.name = name
    bone.position.set(...def.offset)
    rig[name] = bone
    const parent = rig[def.parent] || model
    parent.add(bone)
  }
  model.bind(new THREE.Skeleton(Object.values(rig)))
  model.scale.setScalar(scale)
  model.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,ally ? 1.46 : .81,0),ally ? 4.42 : 2.63)
  root.add(model)
  const {hips,spine,head,hair,cape,orbit} = rig
  const pole = kind==='samurai'||kind==='mage'
  const archer = kind==='archer', mage = kind==='mage'
  const heavy = kind==='boss'||kind==='brute'
  const phase = nextPhase = (nextPhase + 2.39996) % (2*pi)
  let cycle = phase, run = 0, fall = 0, kneel = 0, lastHp, recoil = 0
  function update(dt,time,state) {
    const t=time+phase
    const fear=Math.min(1,(state.fear||0)*.01)
    const attack=state.attack||0, cast=state.cast||0
    const lean = sin(pi*attack)
    const wind = sin(2*pi*attack)*lean
    const reach = lean**4
    const spell = sin(pi*cast)
    const breath = sin(t*2.65)
    const shaking = sin(t*31)*(fear**2)
    const stun = state.stun > 0 ? 1 : 0
    recoil = state.hp < lastHp ? 1 : Math.max(0,recoil-7*dt)
    lastHp = state.hp
    battle.set(recoil*recoil, state.slow > 0 ? 1 : 0, stun, state.shield > 0 ? 1 : 0)
    run += ((state.moving ? 1 : 0)-run) * (1-Math.exp(-dt*14))
    kneel += ((state.cleaning ? 1 : 0)-kneel) * (1-Math.exp(-dt*7))
    fall = state.dead ? Math.min(1,fall+dt*2.9) : 0
    const pace = state.slow > 0 ? .6 : state.haste > 0 ? 1.41 : 1
    cycle += dt * run * pace * (ally ? 12.4 : heavy ? 8.1 : 12.65)
    const step = sin(cycle)*run
    const bob = run*(ally ? -.044-.037*cos(2*cycle) : -.018-.017*cos(2*cycle))
    condition.set((state.wet||0)*.01,(state.soil||0)*.01,state.gear||0)
    motion.set(Math.max(fall, (cos(t*1.585)-.989)*89), t, spell,fear)
    hips.position.y = joints.hips.y + bob + .009*breath - .042*fear - .266*kneel - .06*reach - (ally ? 1.027 : .41)*fall
    hips.rotation.set(-.09*kneel - 1.529*fall,.095*step+.11*wind,-.042*step + .047*fall)
    spine.rotation.set(
      (ally ? .018 : .158) + run*.23 + fear*.195 + shaking*.031 + reach*.28 - spell*.19 + kneel*.42 - .19*recoil,
      -.156*step + .041*sin(t*1.6) + (archer ? .51*lean : wind*1.13 + .276*reach),
      .022*breath - .078*step + .051*shaking - .184*spell,
    )
    head.rotation.set(
      (ally ? -.146 : -.257) - run*.16 + .049*breath + fear*.186 - .168*spell - .091*lean,
      sin(t*1.162)*.193*(1-run) - .58*spine.rotation.y + shaking*.064,
      sin(t*1.769)*.043 + .08*shaking + stun*.272*sin(6*t) - .094*recoil,
    )
    if(hair) hair.rotation.set(.036*sin(3.74*t)+.08*run+.124*step-.331*fear, .063*sin(t*2.7), .081*sin(t*2.871) + .16*wind)
    if(orbit) {
      orbit.position.y = 1.78 + .057*breath + .18*spell
      orbit.rotation.set(.17*breath, t*1.94+spell*3.9, .144*sin(t*3.16))
      orbit.scale.setScalar(1 + .45*spell)
    }
    if(kind==='guard') rig.hand1.rotation.y = -.74-.55*lean
    cape.rotation.set(.063*sin(t*3.277)+.242*run+.073*step-.031, .151*sin(t*2.372)-.19*wind, .074*sin(t*2.09)-.15*wind)
    for(const s of sides) {
      const stride = s*step
      const recovery = Math.max(0,-s*cos(cycle))*run
      const stance = Math.max(0,s*cos(cycle))*run
      const planted = s===1 ? reach : 0
      const low = kneel*.87 + .152*fear + planted*.247
      // The heel folds up during recovery, then straightens for the next
      // footfall. The weight-bearing leg flexes under the torso.
      const thigh = .51*stride - .425*recovery - .204*stance - .128*run - low
      const shin = .052 + 1.117*recovery + .399*stance + .242*run + 1.71*low
      rig['thigh'+s].rotation.set(thigh, .067*s, s*(ally ? .106 : .291)+.078*s*lean)
      rig['shin'+s].rotation.x = shin
      rig['foot'+s].rotation.set(-thigh-shin+.055+.422*recovery+.224*Math.max(0,stride),.106*s,0)
      const armed = s<0
      const raise = armed ? (archer ? .87*lean : reach*1.132 + .67*lean) : mage ? 1.06*lean : -.16*lean
      const lift = armed ? spell*1.311 : spell*1.942
      const tension = armed ? .31*fear : 1.25*fear
      const pitch = (armed ? -.112 : -.019) - (ally ? .041 : .241) - stride*(armed ? .211 : .589) - raise - lift - kneel*.51 - .133*tension - (mage&&armed ? .221 : 0)
      const elbow = (armed ? -.556 : -.329) + breath*.049 + shaking*.066 + .406*reach - tension - .465*kneel
      rig['arm'+s].rotation.set(
        pitch*(1-fall),
        (armed ? .152 : -.071) + (armed ? -.94*wind : .19*wind),
        s*((ally ? .19 : .382) + .04*breath + .219*lean + .46*spell + .117*fear + .571*fall),
        'YXZ'
      )
      rig['elbow'+s].rotation.set(elbow*(1-fall),0,-s*(.163*tension + .131*kneel))
      if (armed) {
        const angle = archer ? .14 : mage ? .501 : pole ? .87 : ally ? 1.36 : .903
        const slash = archer ? 0 : ((1.4-angle)*reach - .997*wind - .025*lean)
        rig['hand-1'].rotation.set(
          (angle - pitch - elbow + slash - .46*spell - .179*run)*(1-fall),
          .113*breath - .166*run - (ally ? .88 : 0),
          (archer ? .08 : mage ? .09 : ally ? .19 : .885) + .723*wind - .131*lean + .103*shaking + 1.61*fall,
          'XZY',
        )
      }
    }
  }
  update(0,0,{})
  function dispose() {
    model.skeleton.dispose()
    suit.dispose()
  }
  return {root,update,dispose}
}
