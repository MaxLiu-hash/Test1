// 卡面画在统一画幅上；用不同明度的色块刻出轮廓与受光面。
export interface Ink {
  sky: string; haze: string; hill: string; dark: string; shade: string;
  base: string; lit: string; edge: string; gleam: string;
}

export const inks: Ink[] = [
  ['#345b58','#abbc90','#536d5d','#142d30','#324a43','#668472','#b7c9a5','#efe4aa','#e6aa55'],
  ['#754938','#e4a665','#9b6741','#372d2e','#64423c','#a46d48','#e3a869','#ffe2a4','#83c1a9'],
  ['#484d71','#c6aec0','#72758b','#252d44','#4a4964','#787394','#c4aabc','#f0d9be','#b8dfde'],
  ['#1e546c','#85b3b1','#3e7e92','#152c40','#294d61','#507c86','#a1c0b5','#f3e6bc','#f4a86c'],
  ['#764542','#d77b50','#99523e','#322e34','#604047','#ac5c4c','#e69d69','#ffdc96','#91c6ac'],
  ['#597a81','#c6d6c3','#799ba1','#233c48','#476372','#7293a3','#b4d3cf','#eff1d8','#f1c58d'],
  ['#80794d','#dbc98b','#94905c','#333c32','#556047','#899061','#c3c68b','#feebac','#ed9d77'],
  ['#514363','#b891aa','#795f80','#302a42','#58435f','#8c718a','#c9a5b6','#f8d7c9','#77d8c4'],
].map(([sky,haze,hill,dark,shade,base,lit,edge,gleam]) => ({sky,haze,hill,dark,shade,base,lit,edge,gleam}));

export const p = (d:string, fill:string, opacity=1) => '<path d="'+d+'" fill="'+fill+'"'+(opacity===1?'':' opacity="'+opacity+'"')+'/>';
export const line = (d:string, color:string, width=1, opacity=1) => '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-linecap="round" opacity="'+opacity+'"/>';
export const circle = (cx:number,cy:number,r:number, fill:string,opacity=1) => '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+fill+'" opacity="'+opacity+'"/>';
export const group = (transform:string, body:string) => '<g transform="'+transform+'">'+body+'</g>';
export const star = (x:number,y:number,s:number,fill:string) => group('translate('+x+' '+y+') scale('+s+')',p('M0 -4 1 -1 4 0 1 1 0 4 -1 1 -4 0 -1 -1Z',fill));

// 可重复的刻线/尘埃图案，避免刷新或重放时改变同一张卡的插画。
export function landscape(c:Ink, seed:number,mode:number) {
  let state=(seed+92)>>>0;
  const random=()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  let body='<defs><linearGradient id="__bridgeSky__" x2="0%" y2="100%"><stop stop-color="'+c.sky+'"/><stop offset="1" stop-color="'+c.haze+'"/></linearGradient></defs>'+p('M0 0h160v100H0z',c.sky)+p('M0 0h160v100H0z','url(#__bridgeSky__)');
  const sunX=36+Math.round(random()*88), sunY=24+Math.round(random()*16);
  body+=circle(sunX,sunY,22,c.edge,.52)+circle(sunX,sunY,26,c.haze,.11);
  for(let i=0;i<18;i++){
    const x=Math.round(random()*160),y=Math.round(random()*65);
    if(i%5===0) body+=star(x,y,.46,c.edge);
    else body+=p('M'+x+' '+y+'l4 -.6 5 .5 -7 .5Z',c.edge,.32);
  }
  const ridge=(y:number,fill:string,amplitude:number) => {
    let d='M-10 100V'+y;
    for(let x=0;x<=170;x+=7+Math.floor(random()*10)) d+=' L'+x+' '+Math.round(y-random()*amplitude);
    return p(d+' L171 100Z',fill);
  };
  body+=ridge(75,c.hill,25)+ridge(85,c.shade,20);
  if(mode%3===0) {
    for(let j=0;j<15;j++){
      const x=Math.floor(random()*165),y=78+Math.floor(random()*18),s=.4+random()*.8;
      body+=group('translate('+x+' '+y+') scale('+s.toFixed(2)+')',p('M0 -22 -5 -12 -3 -13 -8 -6 -4 -7 -11 0 12 0 6 -7 9 -6 4 -13 6 -12Z',c.dark));
    }
  } else if(mode%3===1) {
    body+=p('M0 101V49l6 4v8l8 2v-8l5 1v10l3 2v14l20 5v15ZM138 93V68l4 -1 1 -9 4 -1 1 10 4 -2V54l5 -2 3 1v47Z',c.dark,.7);
  } else {
    body+=p('M0 100V71l13 4 2 -16 6 3 4 21 6 -1 4 -10 2 2 7 23 13 3ZM124 100l14 -18 6 2 8 -22 8 -3v41Z',c.dark,.65);
  }
  return body;
}

export function scratches(c:Ink,seed:number) {
  let out='';
  for(let i=0;i<37;i++) {
    const x=(i*47+seed*7)%159,y=(i*23+seed*19)%97,l=i%4+1;
    out+=line('M'+x+' '+y+'l'+l+' -'+(l*.4),i%2?c.edge:c.dark,.5,.28);
  }
  return out;
}

export function rimBand(c:Ink) {
  return line('M2 72v-9m0 -7v-3M157 34v-9',c.edge,.6,.32);
}
