import { circle, group, line, p, star, type Ink } from './artDrawing';

const gold='#efc883',wood='#9b694a';
const radiant=(c:Ink,x:number,y:number) => Array.from({length:12},(_,i)=>group('translate('+x+' '+y+') rotate('+(i*30)+')', p('M0 -34l1.6 -11 -.2 15Z',c.edge,.7))).join('');
function ring(cx:number,cy:number,rx:number,ry:number,color:string,width=1) {
  return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="none" stroke="'+color+'" stroke-width="'+width+'"/>';
}
function bell(c:Ink) {
  return p('M-7 -26l2 -8 5 -3 6 2 3 8 9 4 6 11 1 14 7 10 -2 5 -24 7 -31 -8 -1 -5 8 -9 2 -14 4 -8Z',c.dark)+
    p('M-3 -28l2 -5 4 0 3 5Zm-12 9 9 -5 12 -2 10 5 -9 -1 -13 4 -7 9 -2 10 -5 3 1 -16Z',c.lit)+
    p('M3 -19l12 -2 6 10 1 15 7 8 -11 0 -12 -3 -11 0 -8 4 -9 0 5 -7 5 -4 2 -13Z',c.base)+
    p('M11 -17l7 2 3 11 0 8 5 6 -13 -2 -5 -4Z',c.shade)+
    p('M-24 13l14 -3 18 1 20 4 -20 6 -16 -2Z',c.lit)+p('M-17 14l13 -2 14 2 8 2 -11 2 -13 -2Z',c.dark)+
    p('M-2 4l3 -11 2 5 4 4 -5 -1 -2 5Z',c.edge)+circle(3,19,3.6,gold);
}

export function spell(c:Ink,id:string) {
  let s='';
  if(id==='ember-vessel'||id==='slag-wheel') {
    s+=p('M28 90q8 -19 25 -30l38 -29 -7 13 40 -29 -12 18 38 -27 -16 19 -29 28 -4 8 -18 12 5 -1 -20 16Z','#9b5448',.9);
    s+=p('M37 88q8 -16 25 -26l9 -7 -3 6 43 -33 -9 14 27 -18 -13 16 -26 17 -10 12 -22 13Z','#ed9d61')+p('M44 86l20 -20 17 -9 -5 6 30 -21 -15 18 -21 16Z','#ffdb8a');
    if(id==='ember-vessel')s+=group('translate(70 67) rotate(48)',p('M-13 -17l1 -7 19 -2 4 6 -1 5 10 10 2 12 -6 11 -11 5 -15 -2 -10 -10 -1 -13Z',c.dark)+p('M-10 -20l17 -3 2 4 -17 3Z','#ffcb80')+p('M-7 -12l14 -3 9 9 2 12 -7 10 -12 3 -12 -4 -5 -9 1 -9Z','#bd5a42')+p('M-13 -7l10 -5 -5 9 -1 12 6 8 -10 -4 -4 -8Z','#f6a771')+p('M0 -7l4 6 -5 5 5 5 -7 7 2 -10 -5 -3Z','#ffd78a')+p('M11 -12l6 8 -1 8 -6 4 2 -9Z','#833e39'));
    else s+=group('translate(66 68) rotate(-20)',circle(0,0,21,c.dark)+circle(0,0,17,c.gleam)+[0,60,120].map(a=>group('rotate('+a+')',p('M-2 -21l5 0 -1 42 -4 0Z',c.shade))).join('')+circle(0,0,8,c.dark)+circle(0,0,4,c.edge));
    return s+star(38,87,1.8,'#ffdb8a')+line('M18 86l14 0m5 12 6 -7m67 -63 12 -9m-4 21 19 -16','#fbd390',1.2);
  }
  if(id==='rain-chime') {
    s+=radiant(c,81,55)+ring(80,79,41,9,c.lit,1.4)+ring(80,83,52,13,c.edge,.8);
    s+=group('translate(80 52) rotate(12) scale(1.15)',bell(c))+star(43,42,1,c.edge)+star(115,58,.65,c.gleam);
    for(const [x,y] of [[40,65],[55,27],[115,28],[125,68],[49,50]]) s+=p('M'+x+' '+y+'l1.5 5 -3.5 2 -1 -2Z',c.gleam);
    return s;
  }
  if(id==='glass-rain'||id==='gale-seeds') {
    const leaf=id==='gale-seeds';
    for(const [x,y,scale] of [[44,49,.52],[70,34,.7],[95,55,1.25],[53,78,.88],[121,28,.52],[118,74,.7]]) {
      s+=group('translate('+x+' '+y+') scale('+scale+') rotate(32)',line('M0 -5l1 -27m4 23 3 -14',c.edge,.9,.8)+(leaf?
        p('M-2 15Q-16 8 -10 -9q7 0 10 11 0 -12 12 -19 4 15 -4 22l-4 1 -2 8Z',c.dark)+p('M1 5q1 -12 10 -18 0 11 -8 17Zm-3 2q-8 -3 -7 -12 6 3 7 12Z',c.lit)+p('M-2 7l5 -2 3 4 -5 6 -4 -4Z',c.gleam):
        p('M0 -17l8 9 -4 15 -7 11 -4 -17 2 -12Z',c.dark)+p('M0 -14l6 7 -4 13 -4 6 2 -12Z',c.lit)+p('M-2 -9l-1 9 0 12 -3 -12Z',c.gleam)));
    }
    return s+star(76,73,.85,c.edge);
  }
  if(id==='still-dial') {
    s+=radiant(c,80,52)+group('translate(80 52) rotate(-12)',circle(0,0,28,c.dark)+circle(0,0,25,c.base)+circle(0,0,22,c.shade)+
      Array.from({length:12},(_,i)=>group('rotate('+(i*30)+')',line('M0 -18v-3',c.edge,1.1))).join('')+
      [0,60,120].map(a=>group('rotate('+a+')',line('M0 -34v68m-5 -63 5 5 5 -5m-9 8 4 4 4 -4m-9 39 5 -5 5 5',c.lit,2))).join('')+
      p('M-4 -1l-7 -12 13 9 12 -9 -9 14 -8 5Z',c.edge)+circle(0,0,2.5,c.gleam))+star(45,65,1,c.edge);
    return s;
  }
  const thorn=id==='ink-mire';
  s+=ring(81,77,47,11,c.dark,3)+p('M23 77q12 -11 33 -6 -18 -7 -8 -13 13 -6 28 0 -8 -9 1 -13 12 -6 25 9 12 -4 20 1l-6 6 13 4 -5 4 12 6 -11 6 -22 3 -7 4 -27 -1 -14 -3 -19 -1Z',c.base);
  s+=p('M32 76l23 -4 15 3 25 -7 24 1 -19 4 19 2 -17 6 -34 2Z',c.lit)+p('M49 76l12 -2 13 1 10 -2 7 2 -15 4 -16 -1Z',c.dark);
  if(thorn) s+=p('M53 76q-8 -13 -13 -18l-4 1 3 -3 -3 -14 7 11 4 -3 -1 7 13 12Zm17 3q15 -22 9 -35l-7 1 5 -6 -7 -13 11 9 5 -4 -2 10q7 16 -8 37Zm26 -1q18 -12 22 -29l-3 -6 5 3 9 -8 -6 13 2 5 -5 -1q-5 16 -17 23Z',c.dark)+line('M76 73q11 -18 6 -32m19 32 11 -13',c.gleam,1);
  else s+=line('M48 68q-11 -15 22 -17t21 -18q-4 -3 -11 -2m11 24q26 -6 19 -17m-48 25q-20 -2 -17 -12',c.edge,2.2,.85)+circle(67,37,2.8,c.gleam);
  return s+star(104,29,.74,c.edge);
}
function masonry(c:Ink) {
  return p('M35 101l9 -8 6 -3 3 -31 17 -11 36 -1 12 11 3 30 10 8 4 6Z',c.dark)+
    p('M53 63l20 -9 4 39 -28 4Z',c.base)+p('M76 54l27 -2 11 8 3 33 -39 1Z',c.shade)+
    p('M51 61l20 -11 37 -1 9 8 -40 6 -25 6Z',c.lit)+p('M49 90l26 -5 1 9 -28 5Z',c.lit)+p('M78 86l38 -3 2 10 -41 2Z',c.base)+
    line('M52 76l22 -6m-13 3 0 4m3 -10 1 6m17 0 28 -2m-11 1v5',c.dark,.9,.7)+
    p('M61 90l1 -11 4 -4 4 3 0 10Z',c.dark)+p('M96 68l1 -7 3 -2 2 3 -1 5Z',c.dark);
}
export function building(c:Ink,id:string) {
  let s=masonry(c);
  if(id==='twist-tower') {
    s+=p('M49 60l3 -22 4 -5 9 6 24 -22 6 2 -9 23 25 -8 6 8 -3 13 -15 7 -27 4Z',c.dark);
    s+=p('M55 54l3 -15 8 5 24 -24 -10 20 4 6 -15 10Z',wood)+p('M59 40l5 3 26 -23 -16 23 -9 8Z',c.lit);
    s+=p('M41 59q-7 -13 5 -22 19 -14 49 -6 19 7 32 6 -17 7 -34 0 -27 -6 -44 3 -8 5 -6 15Z',c.dark)+p('M42 50q1 -16 26 -18 14 -2 29 2l19 5 -25 -3q-31 -5 -46 8Z',gold);
    s+=line('M44 55l36 -12 45 -6',c.edge,.9)+line('M74 45l49 -33',c.edge,2.2)+p('M117 14l12 -5 -7 10 -1 -4Z',c.lit);
    s+=p('M48 60l22 -9 25 -2 16 -7 1 10 -17 7 -25 1 -18 7Z',wood)+line('M54 60l15 -6 24 -2',gold,1);
  }else if(id==='coal-bell') {
    s+=p('M45 60l4 -25 -4 -7 8 -5 3 -11 6 9 35 -5 5 -9 5 8 9 4 -2 8 1 27 -10 2 -2 -31 -43 7 -2 26Z',c.dark)+p('M53 30l1 -5 49 -7 8 3 -50 9 -8 28Z',wood)+group('translate(82 44) scale(.77)',bell(c));
  }else if(id==='echo-kiln') {
    s+=p('M43 62q0 -20 13 -28l7 -14 -2 -7 20 -5 10 5 -3 6 3 12q19 1 26 18l3 11 -24 8 -38 3Z',c.dark)+p('M48 58q4 -13 15 -22l5 -15 16 -5 0 18 -12 6 -9 18Z',c.lit)+p('M64 18l0 -5 17 -3 7 3 -10 4Z',c.edge)+p('M68 60q1 -17 18 -23 19 -2 25 16l-13 9Z',c.base)+p('M79 60q1 -13 11 -16l7 2 6 11 -13 4Z',c.dark)+p('M85 58l3 -10 2 4 5 -3 1 7Z','#f3ac6c');
    s+=line('M70 9q-8 -4 -2 -8m9 7q8 -5 4 -9',c.haze,2,.7);
  }else if(id==='aurora-loom') {
    s+=p('M47 61l10 -28 23 -22 20 4 17 36 -2 9 -9 -3 -12 -32 -12 -4 -15 17 -9 23Z',c.dark)+p('M53 58l9 -23 20 -21 15 3 -14 1 -15 22 -7 15Z',c.lit)+p('M63 47l19 -15 22 3 -2 6 -18 -2 -19 13Z',c.gleam);
    for(let i=0;i<5;i++)s+=line('M'+(66+i*7)+' '+(34-i*1.8)+'l5 26',c.edge,.8);
    s+=p('M64 56l22 -15 14 1 -9 9Z',c.lit);
  }else if(id==='seed-well') {
    s+=p('M45 51l23 -9 38 -5 15 7 -2 8 -24 11 -33 0 -17 -5Z',c.dark)+p('M47 51l27 -9 30 -3 12 4 -27 10 -27 3Z',c.lit)+p('M60 51l17 -6 27 -3 4 2 -21 7Z',c.dark);
    s+=p('M64 51l5 -28 9 -6 22 -3 8 6 1 20 -6 2 -3 -21 -22 3 -6 26Z',wood)+line('M86 23v18m10 -20v15',c.edge,1)+p('M79 42l10 -9 6 4 -6 9Z',c.gleam);
    s+=p('M81 18q-16 -4 -14 -13 12 1 17 8 2 -11 14 -13 -2 13 -11 17Z',c.lit);
  }else{
    for(const [x,y,h] of [[50,38,24],[60,25,34],[72,31,28],[86,12,42],[102,20,32],[113,32,21]])s+=p('M'+x+' '+(y+h)+'l-2 -'+h+' 3 -7 2 6 4 -6 -1 7 3 3 -2 '+(h-3)+'Z',c.dark)+line('M'+(x+1)+' '+(y+3)+'l1 '+(h-6),c.lit,2)+circle(x+2,y+2,1,c.gleam);
  }
  return s;
}
