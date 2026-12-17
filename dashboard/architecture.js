/* Fixed architectural plate. Coordinates follow the original floor plan, not
   the editable test-cell dimensions. Every face uses the same parallel projection. */
window.MDPArchitecture = (() => {
  'use strict';
  const spaces = { living: 'Living room', kitchen: 'Kitchen', bedroom: 'Bedroom', hall: 'Hall' };
  const zones = {
    living:  [0, 0, 550, 400, '#e4c6a1'],
    kitchen: [550, 0, 450, 250, '#cdceac'],
    hall:    [0, 400, 550, 240, '#e7d6b8'],
    bedroom: [550, 250, 450, 390, '#c8d4d1']
  };
  const p = (x,y,z=0) => [410 + (x-y)*.5, 119 + (x+y)*.25 - z*.56];
  const group = (attributes, inner) => '<g ' + attributes + '>' + inner + '</g>';
  const at = (x,y,z,inner) => group(`transform="translate(${p(x,y,z)})"`,inner);
  const plane = (x,y,z,face,inner) => {
    const matrix = {floor:'.5 .25 -.5 .25', front:'.5 .25 0 -.56', side:'-.5 .25 0 -.56'}[face];
    return group(`transform="matrix(${matrix} ${p(x,y,z).join(' ')})"`,inner);
  };
  const rect = (x,y,w,h,c,r=0,attr='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${attr}/>`;
  const ring = (x,y,r,c,attr='') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${attr}/>`;
  const path = (d,c,attr='') => `<path d="${d}" fill="${c}" ${attr}/>`;
  const line = (d,c='#706551',w=1) => path(d,'none',`stroke="${c}" stroke-width="${w}"`);
  const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const palette = {
    stone:['#faf1dc','#dfcfb6','#b9a78e'], wood:['#dfb47e','#b07b50','#926345'],
    oak:['#f1d6ab','#cca16d','#b48a5c'], dark:['#88705b','#65503d','#544030'],
    cream:['#fff6de','#e4d6bf','#c2b599'], olive:['#a7ac83','#888e64','#6c7655'],
    linen:['#fff9e8','#e9dfc9','#c9c2af'], clay:['#e2a17a','#c47b58','#a45c40'],
    slate:['#acc0c5','#859fa9','#678595'], ink:['#586059','#3b433e','#252d2b']
  };
  function box(x,y,z,w,d,h,color,edge=true) {
    const [top,front,side] = palette[color] || color;
    const a=p(x,y,z+h), b=p(x+w,y,z+h), c=p(x+w,y+d,z+h), e=p(x,y+d,z+h);
    const drop=h*.56;
    return group(edge?'class="solid"':'',
      path(`M${e}L${c}v${drop}L${p(x,y+d,z)}Z`,front) +
      path(`M${c}L${b}v${drop}L${p(x+w,y+d,z)}Z`,side) +
      path(`M${a}L${b} ${c} ${e}Z`,top));
  }
  const floor = (x,y,z,svg)=>plane(x,y,z,'floor',svg);
  const shadow = (x,y,w,d,z=0) => floor(x,y,z, rect(-7,-6,w+19,d+21,'#553c23',13,'opacity=".23" filter="url(#soft)"'));
  function cylinder(x,y,z,r,h,top,base) {
    const q=r*.7, v=q*.5, u=h*.56;
    return at(x,y,z,`<path d="M${-q} 0v${-u}h${2*q}v${u}a${q} ${v} 0 0 1 ${-2*q} 0" fill="${base}"/>
      <ellipse cy="${-u}" rx="${q}" ry="${v}" fill="${top}" stroke="#594b3338" stroke-width=".5"/>`);
  }
  // Rounded cushions drawn on successive horizontal planes.
  function cushion(x,y,z,w,d,h,color,r=9) {
    const [top,front,side]=palette[color] || color;
    return floor(x,y,z,rect(0,0,w,d,side,r)) +
      floor(x,y,z+h/2,rect(0,0,w,d,front,r)) +
      floor(x,y,z+h,rect(0,0,w,d,top,r,'stroke="#66412d30"')+
      rect(4,4,w-8,d-8,'none',r*.7,'stroke="#fffce675" stroke-width="1.6"'));
  }
  const defs = `<defs>
    <filter id="soft" x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation="8"/></filter>
    <linearGradient id="glass" x2=".2" y2="1"><stop stop-color="#ecf3eb"/><stop offset="1" stop-color="#a7c0c5"/></linearGradient>
    <linearGradient id="shade" x2="0" y2="1"><stop stop-color="#765032" stop-opacity=".21"/><stop offset="1" stop-color="#765032" stop-opacity="0"/></linearGradient>
    <linearGradient id="stream"><stop stop-color="#5385a0" stop-opacity="0"/><stop offset=".27" stop-color="#6197b3"/><stop offset=".7" stop-color="#6b9eb8"/><stop offset="1" stop-color="#6396b4" stop-opacity=".1"/></linearGradient>
    <pattern id="boards" width="216" height="44" patternUnits="userSpaceOnUse"><path d="M0 0h216M0 22h216M12 0v22m108 0v22" stroke="#876234" opacity=".24" fill="none"/><path d="M0 1h216M0 23h216" stroke="#fff8e0" opacity=".7"/><path d="M0 5h155m-93 9h154M0 31h33m7 3h80m10-6h86" stroke="#947659" opacity=".11"/></pattern>
    <pattern id="tiles" width="52" height="52" patternUnits="userSpaceOnUse"><path d="M0 52V0h52" stroke="#5b6149" opacity=".28" fill="none" stroke-width="2"/></pattern>
    <pattern id="speck" width="27" height="16" patternUnits="userSpaceOnUse"><path d="M3 5h2m13 4h1m-8 3h2M21 2h1M7 8h.6" stroke="#665844" stroke-width=".8" opacity=".36"/></pattern>
    <pattern id="woven" width="5" height="6" patternUnits="userSpaceOnUse"><path d="M1 0v6M3 0v6M0 1h5" stroke="#fff8df" opacity=".32" stroke-width=".8"/></pattern>
    <g id="plant">
      <path d="M-14-18L-11-2Q0 5 11-2L14-18" fill="#b87552"/><path d="M-14-18L-11-2Q-4 2 3 1L5-18" fill="#d6946a"/>
      <ellipse cy="-18" rx="14" ry="6" fill="#e3ae80"/><ellipse cy="-18" rx="12" ry="4.5" fill="#594632"/>
      ${repeat(12,i=>{
        const x=[-15,9,24,-21,5,-4,19,-18,-8,11,-16,6][i],y=[-60,-67,-52,-45,-54,-63,-39,-32,-46,-36,-25,-29][i];
        return `<path d="M0-16Q${x*.1} ${y+15} ${x} ${y}" stroke="#536034" fill="none"/>
          <path d="M${x} ${y}q${-x*.9} -2 ${-x*.72} 15Q${x} ${y+16} ${x} ${y}" fill="${['#6f7d46','#8f9b56','#4d6337','#697b42','#a0a562'][i%5]}"/>`;
      })}
    </g>
    <g id="rotor">${repeat(3,i=>`<path transform="rotate(${i*120})" d="M-3 0L-6-25Q-4-32 5-28L3-2Z" fill="#74624b" stroke="#534737" stroke-width=".6"/>`)}<circle r="6" fill="#e8d3ac" stroke="#74624b"/></g>
  </defs>`;
  const plant = (x,y,z=0,k=1) => at(x,y,z,`<ellipse rx="${16*k}" ry="${5*k}" fill="#573c2630"/><use href="#plant" transform="scale(${k})"/>`);
  function foundation() {
    let rooms='';
    for(const [name,[x,y,w,d,color]] of Object.entries(zones)) {
      rooms+=group(`data-space="${name}" class="space"`, floor(x,y,0,
        rect(0,0,w,d,color)+rect(0,0,w,d,color,0,'class="heat"')+
        rect(0,0,w,d,`url(#${name==='kitchen'?'tiles':'boards'})`)+
        rect(0,0,w,46,'url(#shade)')+rect(0,-30,d,48,'url(#shade)',0,'transform="rotate(90) translate(0 -18)"')+
        rect(12,12,w-24,d-24,'none',0,'class="selection"')));
    }
    return floor(-25,-25,-51,rect(0,0,1070,708,'#5e4e32',14,'filter="url(#soft)" opacity=".19"'))+
      box(-13,-13,-47,1026,666,12,['#b3a58f','#c8bba3','#988b74'])+
      box(-20,-20,-36,1040,680,34,['#f8efd9','#dfd1b8','#b8a88f'])+
      plane(-20,660,-36,'front',rect(0,0,1040,34,'url(#speck)'))+
      plane(1020,-20,-36,'side',rect(0,0,680,34,'url(#speck)'))+
      box(-20,-20,-3,1040,680,3,'stone')+rooms;
  }
  // The frame stays fixed. Only the sliding vent sash moves with opening fraction.
  function facade(space,x,y,len,offset,w,side=false) {
    const face = side?'side':'front', h=184, sill=62, win=99;
    const wall=(start,z,width,height)=>side ? box(x-20,y+start,z,20,width,height,'stone') : box(x+start,y-20,z,width,20,height,'stone');
    const glass=plane(x+(side?0:offset),y+(side?offset:0),sill,face,
      rect(0,0,w,win,'#756f5f')+rect(4,4,w-8,win-8,'url(#glass)')+
      path(`M5 6h24l60 88H65ZM39 6h9l60 88h-9Z`,'#fff9e75a')+
      repeat(3,i=>rect(1+i*w/3,0,5,win,'#fff7e0')+rect(6+i*w/3,0,1,win,'#7f705d'))+
      rect(0,win-2,w,3,'#fff9ea')+rect(0,29,w,4,'#fff7e0')+
      (space?group(`data-vent="${space}"`,
        rect(w/3+4,2,w/3-5,26,'#4f6154')+
        group('class="sash"',rect(w/3+4,2,w/3-5,26,'#afc4c6')+repeat(3,i=>rect(w/3+4,6+7*i,w/3-5,3,'#f6ebcf')))):''));
    return wall(0,0,offset,h)+wall(offset,0,w,sill)+wall(offset+w,0,len-w-offset,h)+
      glass+wall(offset,sill+win,w,h-win-sill)+
      (side?box(x-2,y+offset-7,sill-5,14,w+14,6,'linen'):box(x+offset-7,y-2,sill-5,w+14,14,6,'linen'))+
      wall(0,h,len,4)+wall(0,0,len,8);
  }
  function art(x,y,z,w,h,side=false) {
    return plane(x,y,z,side?'side':'front',
      rect(-2,-3,w+4,h+5,'#8a7356')+rect(0,0,w,h,'#f9f1d9')+rect(6,6,w-12,h-12,'#e5d7bb')+
      ring(w*.45,h*.61,Math.min(w,h)*.21,'#bd6f48')+
      path(`M6 6v${h*.24}Q${w*.38} ${h*.58} ${w-6} ${h*.25}V6Z`,'#899172')+
      path(`M6 6v7Q${w*.55} 11 ${w-6} ${h*.38}V6Z`,'#535e4c'));
  }
  function rug(x,y,w,d,base,border) {
    return floor(x,y,1,rect(0,0,w,d,base,3)+rect(0,0,w,d,'url(#woven)')+
      rect(7,7,w-14,d-14,'none',0,`stroke="${border}" stroke-width="3"`)+
      rect(14,14,w-28,d-28,'none',0,`stroke="${border}" stroke-width="1"`)+
      repeat(Math.floor(w/5),i=>line(`M${i*5} -5v5m0 ${d}v5`,border,1.4)));
  }
  function device(id,content) {
    return group(`class="appliance-device" tabindex="0" role="button" data-appliance="${id}"`,`<title>${id.replace('-',' ')} · toggle simulated load</title>`+content);
  }
  function fan(id,x,y,z,k=1) {
    return device(id,at(x,y,z,`<g transform="scale(${k})"><path d="M0 -15V0" stroke="#615748" stroke-width="2"/><ellipse cy="-15" rx="4" ry="2" fill="#544e42"/>
      <g transform="scale(1 .52)"><circle r="32" fill="transparent"/><g class="rotating"><use href="#rotor"/></g></g><circle r="2.3" class="led"/></g>`));
  }
  function lamp(id,x,y,z,pendant=true) {
    return device(id, at(x,y,z,(pendant?line('M0 -38V-7','#564f42',1.2):'<ellipse cy="14" rx="7" ry="3" fill="#907456"/>'+line('M0 0V14','#907456',2))+
      ring(0,2,20,'transparent')+ring(0,2,14,'#ffe697','class="light-bloom" filter="url(#soft)"')+
      path('M-12 2Q-11-10 0-10T12 2Z',pendant?'#9d6842':'#fff0cf','stroke="#745633" stroke-width=".7"')+
      '<ellipse cy="2" rx="12" ry="4" fill="#745d3e"/><ellipse cy="2" rx="10" ry="3" class="bulb"/>'));
  }
  function living() {
    const sofa=shadow(51,55,268,97)+box(56,60,4,254,85,15,'dark')+
      cushion(48,49,15,270,98,18,'clay')+box(52,53,31,260,13,46,'clay')+
      repeat(3,i=>cushion(69+76*i,76,33,74,68,13,'clay')+
        cushion(69+76*i,60,47,74,20,28,['#edb08a','#d88a64','#bc6c49']))+
      cushion(48,51,32,22,99,27,'clay')+cushion(297,51,32,22,99,27,'clay')+
      cushion(78,88,46,37,19,14,'linen')+cushion(244,88,46,37,20,14,'olive');
    const tv=shadow(365,11,150,44)+box(366,10,5,151,43,32,'wood')+box(365,10,37,154,45,4,'oak')+
      plane(366,54,5,'front',line('M49 0V32M101 0v32','#855e3a',1.5)+rect(3,6,42,21,'#836246')+rect(104,6,44,21,'#836246'))+
      device('television',box(414,22,41,51,16,4,'ink')+box(383,21,45,115,6,70,'ink')+
      plane(383,28,45,'front',rect(4,4,107,62,'#303b38',0,'class="screen"')+
        path('M5 5h24l62 60H67Z','#ffffff12')+ring(108,2.3,1.6,'#bab48e','class="led"')));
    const table=shadow(152,202,137,74)+repeat(2,i=>box(161+104*i,209,0,8,56,30,'dark'))+
      box(151,200,30,136,74,7,'oak')+box(174,228,37,39,26,4,'slate')+
      box(177,225,41,33,24,4,'linen')+plant(259,224,38,.36);
    const chair=shadow(358,204,78,82)+box(360,205,5,72,78,18,'wood')+
      cushion(354,204,22,80,79,16,'olive')+box(419,205,34,13,76,34,'olive')+
      repeat(2,i=>box(355,202+70*i,33,78,10,14,'olive'));
    return group('data-space="living"',rug(70,94,330,226,'#e7d7bb','#bb936b')+
      art(346,1,119,54,52)+art(418,1,119,42,52)+tv+plant(34,61,0,1.05)+sofa+
      table+chair+plant(46,356,0,1.27)+
      fan('living-fan',278,182,166,1.16)+lamp('living-light',419,256,130));
  }

  function kitchen() {
    const cupboards=shadow(570,0,401,68)+box(570,0,0,404,61,9,'dark')+
      repeat(6,i=>box(568+57*i,2,8,56,63,62,'olive')+box(582+57*i,65,57,28,3,3,'ink'))+
      box(565,0,70,354,69,6,'linen')+
      floor(678,14,76,rect(0,0,67,43,'#acb3a9',4)+rect(4,4,59,35,'#738881',4)+ring(35,19,4,'#56645e'))+
      at(707,13,77,line('M0 0v-10q-1-8-9-3v4','#596260',2.4))+
      floor(794,12,76,rect(0,0,73,47,'#303933',3)+repeat(4,i=>ring(19+34*(i%2),12+23*(i>1),9,'none','stroke="#aaa99e" stroke-width="2"')))+
      box(565,0,111,60,40,61,'oak')+box(625,0,111,43,40,61,'oak')+plant(598,49,76,.36);
    const fridge=device('refrigerator',box(914,3,2,74,72,151,'cream')+box(914,75,2,74,7,105,'linen')+
      box(914,75,109,74,7,44,'linen')+box(922,83,74,3,4,27,'ink')+box(922,83,115,3,4,19,'ink')+
      at(972,84,130,ring(0,0,2,'#4e5150','class="led"')));
    const hood=device('kitchen-exhaust',box(814,0,136,35,27,47,'slate')+
      box(786,0,122,91,53,16,'cream')+at(858,54,130,ring(0,0,2,'#555','class="led"'))+
      at(829,52,130,ring(0,0,18,'transparent')));
    const island=shadow(659,144,161,63)+box(660,143,5,149,53,58,'oak')+
      repeat(12,i=>box(665+i*12,196,5,3,3,58,'wood'))+box(649,137,63,174,73,7,'linen')+
      cylinder(685,171,70,16,7,'#ad714d','#d69769')+cylinder(685,171,76,9,3,'#99a05a','#acb172')+
      repeat(2,i=>cylinder(681+i*78,225,1,7,36,'#645542','#705e48')+cylinder(681+i*78,225,36,23,8,'#cb895b','#a66649'));
    return group('data-space="kitchen"',cupboards+hood+fridge+island+lamp('kitchen-light',741,169,151));
  }
  function hall() {
    return group('data-space="hall"',rug(153,485,234,102,'#b37253','#f6d6ac')+
      repeat(5,i=>floor(172+i*41,535,2,line('M0 0l16-20 16 20-16 20Z','#e3b893',3)))+
      shadow(40,459,83,41)+box(39,453,0,86,42,59,'wood')+box(36,451,59,92,45,6,'oak')+
      plant(63,472,66,.51)+box(84,466,66,26,16,6,'olive')+art(0,449,83,64,72,true)+
      shadow(446,464,62,129)+box(451,477,3,68,124,101,'oak')+
      repeat(3,i=>box(519,477+i*41,4,4,40,98,'cream')+box(523,496+i*41,44,3,3,17,'dark'))+
      plant(58,591,0,1.12)+plant(430,601,0,.78));
  }
  function bedroom() {
    const bed=rug(627,320,285,256,'#abb8b2','#e8ddc5')+
      shadow(659,335,224,217)+box(657,325,0,227,219,24,'wood')+box(655,316,17,230,13,63,'oak')+
      cushion(660,330,24,220,209,20,'linen')+
      repeat(2,i=>cushion(674+i*99,344,45,91,51,16,'linen',15))+
      cushion(655,408,42,231,138,19,'slate')+cushion(654,398,56,232,34,9,'cream')+
      floor(660,441,62,repeat(29,i=>line(`M${i*7.5} 0q-4 18 0 50t0 44`,'#d2dcda',1.2)))+
      cushion(654,497,60,233,42,6,'olive')+
      floor(658,501,67,line('M0 3h225M0 29h225','#e7dcbe',2));
    return group('data-space="bedroom"',bed+
      box(587,335,1,55,50,44,'oak')+box(585,333,45,59,54,5,'wood')+lamp('bedroom-light',613,359,75,false)+
      box(903,331,1,60,52,44,'oak')+plant(933,355,46,.55)+
      shadow(689,572,140,37)+box(688,568,3,142,36,24,'wood')+cushion(686,565,26,146,42,11,'cream')+
      plant(951,588,0,1.4)+fan('bedroom-fan',833,530,172));
  }
  function walls(x,y,segments,alongX) {
    return segments.map(([start,len,height])=>{
      const part=(z,h,c)=>box(alongX?x+start:x-8,alongX?y-8:y+start,z,alongX?len:16,alongX?16:len,h,c);
      return part(0,height,'stone')+part(height,3,'linen');
    }).join('');
  }
  function scene() {
    const guides= floor(0,0,-47,
      [0,550,1000].map(x=>line(`M${x} -115v870`,'#b5aa90',1.3)).join('')+
      [0,640].map(y=>line(`M-124 ${y}h1248`,'#b5aa90',1.3)).join('')+
      repeat(4,i=>line(`M${(i%2)*1000-12} ${i>1?690:-50}h24m-12 -12v24`,'#8a826c',2)));
    return defs+group('opacity=".48" pointer-events="none"',guides)+foundation()+
      group('data-space="living"',facade('living',0,0,550,85,234)+facade('',0,0,400,160,154,true)+box(-20,-20,0,20,20,188,'stone'))+
      group('data-space="hall"',facade('',0,400,240,122,86,true))+
      group('data-space="kitchen"',facade('kitchen',550,0,470,120,119))+
      group('class="sunlight" pointer-events="none"',floor(0,0,1,
        [0,1,2].map(i=>path(`M${88+i*78} 0h71l-61 296h-71Z`,'#fff7cd')).join('')+
        path('M0 168v135l208 21v-133Z','#fff9cf')))+
      living()+walls(550,0,[[0,136,119],[210,248,79],[531,109,77]],false)+kitchen()+
      walls(0,400,[[0,159,69],[231,312,67]],true)+hall()+
      walls(558,250,[[0,170,83],[243,199,94]],true)+bedroom()+
      walls(0,650,[[0,61,32],[137,413,32],[550,450,32]],true)+
      walls(1010,0,[[0,257,46],[257,115,44],[553,105,44]],false)+
      box(1002,372,0,16,181,10,'cream')+
      plane(1010,372,10,'side',rect(0,0,181,40,'#9ab8c1a8')+rect(0,37,181,4,'#fff7dd')+
        repeat(4,i=>rect(i*59,0,4,40,'#f9ebce'))+
        group('data-vent="bedroom"',rect(61,2,54,32,'#5c726f')+group('class="sash"',rect(61,2,54,32,'#a5bab9')+repeat(4,i=>rect(61,4+i*7,54,3,'#f9ebce')))));
  }
  // Curves illustrate exchange only. Neither wind direction nor inter-room
  // transport is part of the one-opening pressure model.
  const streams = {
    living:'M605 48 C572 63 584 113 512 127 S447 127 417 170 S357 248 272 238',
    kitchen:'M855 166 C818 196 828 260 774 257 S712 251 676 295 S618 302 611 294',
    bedroom:'M944 427 C899 397 852 430 802 453 S724 513 664 472 S621 421 548 449'
  };
  const pins = {
    living:[328,207,205,123,6,16], kitchen:[763,287,828,157,82.8,21.6],
    hall:[270,327,188,427,8,73], bedroom:[689,437,809,494,81,84.5]
  };
  function mount() {
    const map=document.querySelector('#apartment-map');
    map.innerHTML=scene()+Object.entries(streams).map(([name,d]) =>
      group(`class="streams" data-flow="${name}"`,repeat(3,i=>
        group(`transform="translate(${i*2} ${(i-1)*8})"`,path(d,'none','class="under"')+
          path(d,'none','class="trail"')+path(d,'none',`class="current" style="animation-delay:-${i*.66}s"`))))).join('')+
      Object.entries(pins).map(([name,[x,y,u,v]])=>{
        const end=name==='living'?62:name==='hall'?81:u+98;
        return group(`class="leader" data-leader="${name}"`,path(`M${x} ${y}L${u} ${v}H${end}`,'none'))+
          group(`class="probe" role="button" tabindex="0" data-probe="${name}" transform="translate(${x} ${y})"`,
            ring(0,0,19,'transparent')+ring(0,0,12,'none','class="echo"')+
            ring(0,0,8,'#fffdf1','class="outline"')+ring(0,0,4.2,'currentColor','class="core"'));
      }).join('');
    document.querySelector('#annotations').innerHTML=Object.entries(pins).map(([name,[,,,,x,y]]) =>
      `<button data-room="${name}" style="left:${x}%;top:${y}%"><span>${spaces[name]}</span><b></b></button>`).join('');
  }
  return {mount,spaces};
})();
