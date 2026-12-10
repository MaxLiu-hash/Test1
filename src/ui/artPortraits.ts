import { circle, group, line, p, star, type Ink } from './artDrawing';

const skin={shadow:'#8d564b',mid:'#c38766',light:'#edb58a',edge:'#ffdab1'};
const metal={ink:'#273c42',shadow:'#52666a',mid:'#8b9b92',bright:'#c6ceae',glint:'#f5e7b4'};

/** 帆盾为三棱形，头盔有海鸟式护颊和一条定向护眼缝。 */
export function shieldGuard(c:Ink,version=0) {
  const feathers=version===1
    ? p('M59 26 56 17 67 21 61 11 74 14 73 6 86 14 92 25 87 33Z','#f79e5c')+p('M67 21 70 16 82 23 85 28 73 28Z','#ffce85')
    : version===2 ? p('M54 46Q42 29 55 22l-1 -9 8 4 7 -11 6 6 8 -8 3 9 8 -3 0 11 10 5 -4 10Z','#dce3cd')
    : p('M59 32Q50 27 44 16q13 5 25 2l20 9 -2 9Z',c.shade)+p('M49 18q14 6 24 3l10 6 -16 -2Z',c.lit);
  let s=p('M12 109q7 -28 28 -39l17 -12 19 -9 23 5 20 14 34 33Z',c.dark);
  s+=p('M10 103l23 -23 28 -19 26 -4 -3 21 -20 22Z',c.base)+p('M14 103l28 -29 17 -6 -15 11 -12 21Z',c.lit);
  s+=p('M81 60l14 -7 24 15 17 18 -15 14 -42 5 -11 -20Z',metal.shadow)+p('M92 63l13 -1 15 11 -13 6 -21 -4Z',metal.mid);
  s+=p('M65 57l26 -5 10 12 -11 11 -22 2 -13 -11Z',c.dark)+p('M64 63l27 -4 5 4 -15 8 -16 1Z',c.lit);
  s+=feathers;
  s+=p('M49 44q1 -18 19 -24l15 -1q16 4 20 17l2 11 -4 5 -2 13 -13 9 -18 -5 -11 -11 -11 -6Z',metal.ink);
  s+=p('M52 42q1 -14 14 -20l13 -1 -7 15 -13 8Z',metal.mid)+p('M70 25l10 -4 8 2 -8 15 -10 3Z',metal.bright)+p('M83 23q14 1 18 16l-16 -1 -5 -1Z',metal.shadow);
  s+=p('M50 43l18 -3 16 -6 20 5 3 7 -21 1 -22 6 -15 -4Z',metal.mid)+p('M51 43l17 -3 17 -6 17 4 -13 0 -24 7 -13 1Z',metal.glint);
  s+=p('M62 50l24 -7 19 1 -3 7 -11 -1 -5 4 -16 2Z',metal.ink)+p('M74 49l10 -3 -3 3 -7 2Zm18 -3 8 0 -2 2 -7 0Z',c.gleam);
  s+=p('M60 50l8 1 5 5 10 -2 -5 11 -8 1 -7 -9Z',metal.shadow)+p('M90 48l9 1 3 8 -7 6 -7 -2 -9 4 2 -11Z',metal.bright)+p('M89 50l4 1 -2 7 -9 4 1 -4Z',metal.mid);
  s+=p('M95 53l4 -2 1 4 -5 2Zm-1 5 5 -2 -1 3 -5 2Z',metal.ink)+line('M53 40l4 -9m5 -5 9 -3M83 68l8 -3',metal.glint,1);
  s+=p('M30 77l21 -13 14 8 -6 13 -23 11 -16 -5Z',metal.ink)+p('M32 78l19 -11 11 5 -9 5 -25 11Z',metal.bright)+p('M27 90l27 -11 7 -5 -4 9 -20 10Z',metal.mid)+circle(50,73,1.6,metal.glint);
  if(version===1) {
    s+=p('M75 100l31 -31q-1 -13 9 -22 13 -10 25 -3 5 11 -4 23 -9 12 -21 10l-22 27Z',metal.ink)+p('M110 68q-2 -13 10 -19 9 -5 16 -2 -5 17 -21 24Z',c.base)+p('M118 61l12 -9 -5 11 -10 6Z',c.gleam);
  } else {
    s+=p('M73 101l12 -31 18 -17 32 5 8 13 -3 31Z',metal.ink)+p('M78 100l10 -28 16 -16 28 5 7 10 -5 29Z',metal.bright);
    s+=p('M82 101l9 -27 15 -15 23 5 6 9 -5 28Z',c.base)+p('M107 60l-5 30 27 10 6 -28Z',c.shade)+p('M88 95l6 -18 10 -10 -5 22Z',c.lit);
    s+=p('M99 97l7 -30 2 20 10 5 -12 2 -1 7Z',metal.glint)+circle(106,62,1.5,metal.ink)+circle(130,69,1.6,metal.bright);
  }
  return s;
}

export function ranger(c:Ink,version=0) {
  const hair=version?'#e5dcc5':'#583530';
  let s='';
  // 束在肩后的羽箭与前景弩臂使弓手的剪影在小卡面上仍清楚。
  for(let i=0;i<3;i++)s+=group('translate('+(i*4)+' '+(i*1.6)+') rotate('+(-29+i*4)+' 48 65)',line('M47 78V22','#e9c393',1.6)+p('M46 29l-4 -7 0 -8 5 5 4 -6 0 8 -3 7Z',c.lit)+line('M47 17v11',c.dark,.6));
  s+=p('M13 106q7 -20 34 -35l17 -15 17 -3 25 5 15 20 22 25Z',c.dark)+p('M21 102l20 -24 26 -15 11 9 -13 31Z',c.base);
  s+=p('M47 80l17 -13 11 1 -13 7 -7 18 -14 9Z',c.lit)+p('M78 66l21 -9 15 12 6 24 -44 13 -14 -17Z',c.shade);
  s+=p('M63 55l3 15 11 10 20 -8 3 -13 -16 -8Z',hair);
  s+=p('M51 59l3 -17q-1 -24 24 -31 22 -4 34 22l-6 22 5 11 -11 9 -12 -10 -17 1 -13 8 -15 -4Z',c.dark);
  s+=p('M53 52q-1 -20 16 -32l13 -6 -13 14 -6 15 2 16 -8 9 -8 -1Z',c.base);
  s+=p('M69 28l9 -10 9 -3 16 9 6 11 -24 -5 -22 11Z',c.lit)+p('M86 17l12 7 7 8 -19 -5 -15 3Z',c.base);
  s+=p('M60 45l9 -12 16 -6 19 5 8 7 -9 6 -14 -3 -16 8 -11 6Z',c.dark)+p('M61 42l11 -10 13 -4 20 5 3 3 -21 -4 -14 5 -9 7Z',c.edge);
  s+=p('M70 46l12 -9 15 1 5 6 -2 6 5 5 -4 2 -1 7 -8 5 -12 -1 -7 -7 -7 -6Z',skin.shadow)+p('M78 43l8 -5 13 3 -1 8 6 5 -7 2 -3 8 -10 2 -8 -8Z',skin.mid)+p('M86 40l10 2 -2 9 7 3 -7 1 -3 -3 -7 -1Z',skin.light);
  s+=p('M75 47l8 -3 6 2 -4 1 -8 2Zm17 -3 7 -2 1 2 -5 2Z',c.dark)+p('M83 47l5 -1 -2 1.7 -3 .4Zm13 -2 3 -1 -1 1.6 -2 .5Z','#fff3ce');
  s+=p('M91 59l8 -1 -4 3 -5 -1Z',skin.shadow)+line('M78 52l5 2m2 1 3 .8',skin.edge,.8);
  s+=p('M70 43l5 -4 -3 13 2 9 -5 7 -4 -9Z',hair)+p('M64 55l5 5 -1 10 4 5 -4 5 -2 -4 -6 4 3 -9 -2 -5Z',hair);
  s+=p('M58 66l13 -4 8 3 17 4 8 -4 -2 8 -15 8 -12 -5 -15 3 -9 -6Z',c.base)+p('M63 68l9 -3 15 6 11 0 -9 4 -16 -4 -12 2Z',c.lit);
  s+=p('M104 35l21 -4 9 -9 -6 13 -22 7Z',c.gleam)+line('M108 38l19 -5',c.edge,.8);
  s+=p('M38 101l53 -17 34 -18 6 4 -6 5 -38 18 -33 12Z','#623e32')+p('M46 99l44 -15 34 -18 -1 4 -36 18Z','#d49c63');
  s+=line('M81 98Q83 70 118 48l-4 8M82 98l-4 -5','#d4a466',3)+line('M82 99l36 -51',c.edge,.8);
  s+=p('M59 98l9 -12 8 -4 11 2 4 4 -4 6 -9 -2 -5 6Z',skin.shadow)+p('M71 87l8 -3 6 1 4 3 -3 3 -4 -3 -7 3Z',skin.light);
  return s;
}

export function stag(c:Ink) {
  let s=p('M7 102q15 -20 38 -23l15 -11 24 -8 17 9 6 34Z',c.dark)+p('M15 103l18 -17 25 -6 18 -11 16 3 -24 30Z',c.base);
  s+=p('M45 75l-2 -17 8 -14 9 -6 9 4 3 18 12 7 -6 9 -16 -5 -6 8Z',c.dark)+p('M46 62l6 -14 10 -7 7 5 -8 5 -6 18 -12 13Z','#ad6740');
  s+=p('M50 44l-6 -7 7 1 -1 -7 11 -10 6 3 6 11 -2 8 -12 7Z',c.dark)+p('M51 39l1 -7 9 -8 6 4 -5 6Z','#e4af75')+p('M60 39l7 -6 5 4 -4 8 -6 2Z','#c28d67');
  s+=p('M43 59l-14 5 -18 -2 10 -6 12 2 16 -8Z',c.gleam)+line('M63 58l15 8 12 -3',c.edge,2);
  // 角端开叉、细长耳与颚线共同保留了鹿的特征。
  s+=p('M89 52l-13 -11 -7 -16 -11 -8 -2 -7 13 10 -2 -13 5 1 5 19 3 8 8 6 -3 -10 2 -4 7 18 5 7Z',c.dark);
  s+=p('M106 49l3 -14 10 -11 2 -12 4 -7 0 14 12 -8 -2 6 -10 10 -8 4 -3 13Z',c.dark)+line('M109 46l3 -11 10 -10 12 -10M93 47L78 36 70 13',c.lit,1.4);
  s+=p('M65 106l-3 -18 11 -17 5 -11 -9 -17 13 4 12 9 12 -9 16 -3 -8 12 -6 4 7 7 13 7 0 7 -9 5 -18 -4 -8 23Z',c.dark);
  s+=p('M70 101l-2 -14 11 -15 6 -13 -11 -12 10 3 9 8 12 -8 7 -2 -7 11 7 10 13 7 -3 6 -8 1 -14 -6 -9 11 -4 15Z','#a67851');
  s+=p('M73 102l4 -19 14 -16 3 -10 9 -5 -3 10 -8 13 -11 12 -3 15Z',c.lit)+p('M100 62l6 -5 3 8 4 6 10 6 -4 3 -12 -9 -10 -3Z','#efd19a');
  s+=p('M98 64l8 -2 4 4 -7 -1 -4 2Z',c.dark)+circle(105,65,1,c.edge)+p('M117 76l8 -2 4 2 -1 4 -6 2 -3 -2Z',c.dark);
  s+=line('M81 60l14 12 17 8 11 -2','#553932',2.2)+circle(95,72,2,'#e8bd71')+line('M95 72Q77 78 63 63',c.dark,1.3);
  return s;
}

export function spears(c:Ink,version=0) {
  const soldier=(shift:number,height:number,scale:number,light:boolean) => group('translate('+shift+' '+height+') scale('+scale+')',
    line('M-5 115L21 0','#694631',3)+p('M14 18l4 -13 9 -13 -2 15 -5 11Z',metal.bright)+p('M19 17l8 -25 -2 16Z',metal.shadow)+p('M14 23l5 -7 13 4 -13 4 -9 8Z',c.gleam)+
    p('M-28 99l6 -24 15 -10 2 -11 16 -3 9 10 -1 10 15 11 14 26Z',c.dark)+p('M-21 100l6 -21 15 -11 7 8 -6 17 -4 9Z',light?c.lit:c.base)+
    p('M-7 48l5 -9 10 -6 10 3 7 10 -1 10 -9 10 -12 -4Z',c.dark)+
    p('M-2 50l12 -7 10 2 2 7 -5 4 -2 5 -8 1 -6 -5Z',skin.mid)+p('M11 47l9 -1 2 6 -6 3 -2 4 -2 -3Z',skin.light)+p('M5 50l9 -3 -1 3 -6 2Z',c.dark)+
    p('M-13 50l6 -6 1 -7 10 -8 8 -1 10 8 4 5 7 2 -10 4 -19 3 -14 5Z',c.shade)+p('M-11 49l8 -6 7 -11 8 -2 -4 9 17 2 -14 3Z',light?c.edge:c.lit)+line('M-8 50l13 -4 18 -3',c.lit,1)+
    p('M-8 67l12 -6 13 2 4 -5 4 7 -9 6 -10 2 -14 4Z',c.base)+p('M-7 68L4 63l12 2 -8 3Z',c.edge)+
    p('M8 81l16 -12 6 3 -10 16 -21 14 -10 -7Z',c.shade)+p('M18 74l6 -7 5 0 2 5 -5 7 -5 0Z',skin.light)
  );
  if(version===1) {
    const spear=p('M45 103l35 -67 20 -32 -4 28 -17 16 -27 56Z',c.dark)+p('M53 97l30 -58 14 -29 -5 22 -15 15Z',c.lit)+p('M81 40l16 -30 -6 20Z',c.edge)+p('M74 49l7 -9 6 -1 -5 11 -8 3Z',c.gleam);
    return group('translate(-20 -33) scale(1.34)',soldier(80,18,1.08,true))+spear+star(101,13,.7,c.edge);
  }
  if(version===2) return soldier(12,27,.71,false)+soldier(144,22,.76,false)+soldier(37,14,.86,false)+soldier(115,17,.89,false)+soldier(77,-5,1.14,true)+star(109,10,.7,c.edge);
  return soldier(36,14,.81,false)+soldier(115,17,.88,false)+soldier(77,-5,1.14,true);
}

export function winged(c:Ink,kind:'moth'|'finch'|'kite'|'ray'|'brood') {
  if(kind==='moth'||kind==='brood') {
    const moth=(x:number,y:number,s:number,rot:number) => group('translate('+x+' '+y+') rotate('+rot+') scale('+s+')',
      p('M-4 -5Q-29 -34 -55 -37q4 22 19 36l17 9q-9 -1 -16 -2 4 13 20 18l12 -5 1 -15 3 0 3 15 12 5q15 -4 21 -18l-16 2 17 -9q15 -14 20 -36Q29 -34 4 -5Z',c.dark)+
      [-1,1].map(f=>group('scale('+f+' 1)',p('M3 -2Q27 -29 51 -33L40 -11 25 0 10 7Z',c.lit)+p('M9 -1l33 -25 -8 15 -18 11Z',c.shade)+p('M12 -2l26 -19 -8 11 -10 7Z',c.gleam)+p('M7 8l13 -4 11 3 -8 11 -12 5Z',c.base)+p('M10 11l12 -5 4 1 -7 11 -8 2Z',c.lit)+circle(31,-14,3,c.edge)+circle(31,-14,1.45,c.dark))).join('')+
      p('M-3 -4l-1 -5 3 -3 4 2 1 5 4 8 -5 18 -4 3 -3 -20Z',c.dark)+p('M-1 -4l3 -1 3 7 -3 14 -2 5 -2 -12Z',c.gleam)+line('M-1 -9Q-9 -22 -14 -20m16 11Q9 -24 14 -23',c.edge,1.4)
    );
    return(kind==='brood'?moth(49,28,.38,15):'')+moth(121,30,.43,19)+moth(76,62,1.13,-12)+star(41,67,.9,c.edge)+star(116,82,.55,c.gleam);
  }
  if(kind==='ray') {
    return p('M-5 67Q31 51 60 35l20 -13 15 3 18 18q28 11 53 7 -22 23 -49 24l-20 -5 -10 9q-5 10 -18 13 -13 1 -21 14l-5 0q6 -17 20 -23l7 -9 -12 1q-25 4 -63 -7Z',c.dark)+
      p('M1 65q32 -12 59 -28l22 -11 -13 20 -18 16 -22 3Z',c.lit)+p('M85 26l9 3 20 18 33 6 11 -1 -25 11 -29 -2 -16 -10Z',c.base)+
      p('M9 66l47 -15 18 -13 -11 17 -26 13Zm83 -27 14 11 34 9 -25 0 -17 -6Z',c.gleam)+
      p('M67 65l5 -19 13 -17 9 8 -1 18 -9 16 -11 9Z',c.base)+p('M82 45l4 -9 4 4 -1 14 -5 7Z',c.edge)+circle(75,58,1.8,c.gleam)+circle(95,49,1.8,c.gleam)+line('M19 72l18 2 7 -5 10 2m57 -5 17 3 9 -5',c.edge,1.3);
  }
  let s=p('M-3 34l30 4 22 10 16 3 -7 -12 18 6 11 -14 13 -2 8 8 15 3 -13 7 -6 11 28 -15 31 -34 -9 29 -13 16 -8 4 8 -2 -8 10 -22 9 -21 1 -4 10 5 8 -14 -4 -18 13 5 -20 -5 -8 -14 -2 -19 -12 -16 -17 12 4 -11 -9Z',c.dark);
  s+=p('M4 37l24 4 29 15 13 2 -9 10 -17 -6 -22 -13 14 4Z',c.base)+p('M28 45l22 8 12 7 -13 -1Z',c.lit);
  s+=p('M96 62l23 -11 24 -21 14 -16 -12 24 -25 20 24 -13 -14 12 -20 11Z',c.lit)+p('M105 63l21 -12 23 -24 -7 14 -19 18Z',c.edge);
  s+=p('M65 74l3 -16 11 -10 9 -13 12 -3 6 6 -14 6 -6 13 -7 15 -7 10Z',c.lit)+p('M76 68l8 -18 9 -8 12 -2 -5 9 -8 9 -5 11 -8 7Z',c.base);
  s+=p('M90 39l11 -4 4 3 -9 4Z',c.dark)+circle(99,38,1.45,c.gleam)+p('M105 38l15 3 -11 3 -6 -2Z',c.edge);
  if(kind==='kite')s+=line('M72 78Q54 96 48 85t-20 7q-6 6 -16 2',c.gleam,1.8)+p('M53 86l-11 -9 3 12 -6 4 12 3Z',c.gleam);
  else s+=p('M88 33l-4 -13 7 6 4 -9 4 9 4 -2 -2 8Z',c.gleam);
  return s;
}
