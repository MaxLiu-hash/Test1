import * as T from 'three'
import { Sculpture as S, type Palette as Pal, type P, stream } from './geometry'
import { RULES } from '../sim/rules'

const TAU=Math.PI*2
type Roll=()=>number
const choose=(a:string[],r:Roll)=>a[Math.floor(r()*a.length)]

function island(s:S,x:number,z:number,rx:number,rz:number,h:number,base:number,p:Pal,r:Roll,n=20) {
  const levels:P[][]=[[],[],[],[],[]]
  for(let i=0;i<n;i++) {
    const a=i*TAU/n, deform=.9+r()*.16
    const cx=Math.cos(a)*rx*deform, cz=Math.sin(a)*rz*deform
    const fac=.37+r()*.24
    levels[0].push([x+cx*.93,base,z+cz*.93])
    levels[1].push([x+cx,base-.28-r()*.15,z+cz])
    levels[2].push([x+cx*(.91+r()*.09),base-h*(.35+r()*.13),z+cz*(.92+r()*.12)])
    levels[3].push([x+cx*(.69+r()*.18),base-h*(.76+r()*.13),z+cz*(.68+r()*.22)])
    levels[4].push([x+cx*fac,base-h*(.89+r()*.17),z+cz*fac])
  }
  for(let i=0;i<n;i++) {
    const j=(i+1)%n
    s.tri([x,base,z],levels[0][j],levels[0][i],p.grass)
    for(let k=0;k<4;k++) {
      const a=levels[k][i],b=levels[k][j],c=levels[k+1][j],d=levels[k+1][i]
      const col=k===0?(i%4?p.turf:p.moss):choose(p.rock,r)
      s.tri(a,b,d,col); s.tri(b,c,d,k<1?col:choose(p.rock,r))
    }
    if(i%2===0) {
      let [ax,ay,az]=levels[1][i]; s.gem(ax,ay-.12,az,.29,.49,.3,p.moss)
      if(i%4===0) s.gem(ax,ay-.7,az,.11,.42,.14,p.leaf)
    }
    s.tri(levels[4][i],levels[4][j],[x,base-h*1.15,z],p.rock[0])
  }
}

function bush(s:S,x:number,y:number,z:number,scale:number,p:Pal,ry=0) {
  s.gem(x,y+.27*scale,z,.59*scale,.42*scale,.48*scale,p.leaf,ry)
  s.gem(x+.38*scale,y+.18*scale,z+.03*scale,.42*scale,.29*scale,.36*scale,p.bush,ry+1)
}
function tree(s:S,x:number,y:number,z:number,h:number,p:Pal,r:Roll,broad=false) {
  s.oval(x+.1,y+.015,z+.12,h*.26,h*.16,p.moss,8)
  s.frustum(x,y+h*.22,z,h*.065,h*.044,h*.48,5,'#6e6450',r())
  if(broad) {
    s.gem(x,y+h*.73,z,h*.32,h*.39,h*.27,p.leaf,r()*5)
    s.gem(x+h*.23,y+h*.64,z+h*.02,h*.21,h*.25,h*.22,p.bush,r()*5)
    s.gem(x-h*.15,y+h*.57,z-h*.12,h*.24,h*.27,h*.21,p.pine,r()*5)
  } else {
    s.frustum(x,y+h*.49,z,h*.31,.013,h*.53,6,p.pine,r())
    s.frustum(x,y+h*.66,z,h*.26,.009,h*.48,6,p.leaf,r())
    s.frustum(x,y+h*.85,z,h*.19,.002,h*.40,6,p.leaf,r())
  }
}
function detail(s:S,x:number,y:number,z:number,scale:number,p:Pal,r:Roll) {
  const v=r()
  if(v<.46) {
    s.gem(x,y+.16*scale,z,.43*scale,.36*scale,.3*scale,choose(p.rock,r),r()*4)
    s.gem(x+.38*scale,y+.075*scale,z+.15*scale,.22*scale,.19*scale,.16*scale,p.rock[2],r()*4)
  } else if(v<.66) bush(s,x,y,z,scale*.77,p,r())
  else {
    for(let i=0;i<3;i++) {
      const dx=x+(r()-.5)*scale*.5,dz=z+(r()-.5)*scale*.45
      s.tri([dx-.04*scale,y,dz],[dx+.07*scale,y,dz],[dx+(r()-.5)*.18,y+scale*(.12+r()*.26),dz+.06],p.moss)
    }
    if(v>.85) for(let i=0;i<3;i++) s.gem(x+(r()-.5)*.34,y+.17*scale,z+(r()-.5)*.35,.05,.08,.06,i===0?'#f1b55b':'#f6e2a0')
  }
}

function flag(s:S,x:number,y:number,z:number,k:number,red:boolean,wind:number) {
  s.frustum(x,y+.52*k,z,.037*k,.026*k,1.12*k,5,'#a68b58')
  s.gem(x,y+1.15*k,z,.072*k,.109*k,.07*k,'#e7bd6d')
  const col=red?'#e9784a':'#65c2b0'
  const ox=wind*.5*k
  s.quad([x,y+1.04*k,z],[x+ox,y+.99*k,z+.1*k],[x+ox,y+.67*k,z+.1*k],[x,y+.74*k,z],col)
  s.tri([x+ox,y+.99*k,z+.1*k],[x+wind*.83*k,y+.86*k,z+.03*k],[x+ox,y+.67*k,z+.1*k],col)
}
function windowSlot(s:S,x:number,y:number,z:number,k:number,side=false) {
  if(side) {
    s.box(x,y,z,.035*k,.44*k,.14*k,'#435354'); s.box(x+.018*k,y-.23*k,z,.07*k,.058*k,.23*k,'#ccba90')
  } else {
    s.box(x,y,z,.146*k,.43*k,.03*k,'#475755'); s.box(x,y-.237*k,z+.012*k,.23*k,.065*k,.06*k,'#c3ad87')
  }
}
/** 五层构件组成瞭望塔，砖带、窗、垛口、屋顶和信号幡都直接生成。 */
export function fort(s:S,x:number,y:number,z:number,k:number,p:Pal,red:boolean,main:boolean) {
  const X=(n:number)=>x+n*k,Y=(n:number)=>y+n*k,Z=(n:number)=>z+n*k
  const box=(a:number,b:number,c:number,w:number,h:number,d:number,col:string)=>s.box(X(a),Y(b),Z(c),w*k,h*k,d*k,col)
  const roof=red?'#a55342':p.roof, roof2=red?'#c66948':'#4b9690'
  const n=main?1.14:.9
  s.oval(X(.16),Y(.025),Z(.18),n*1.42*k,n*1.1*k,p.moss)
  box(0,.16,0,n*2.03,.32,n*1.8,'#949783')
  box(0,.53,0,n*1.92,.52,n*1.7,p.stone)
  box(0,1.1,0,n*1.79,.76,n*1.55,p.stone)
  box(0,1.46,0,n*1.91,.13,n*1.67,p.trim)
  box(0,1.57,0,n*1.85,.11,n*1.62,'#aa9d79')
  box(.02,.48,n*.867,n*.55,.67,.062,'#4e5a50')
  s.frustum(X(.02),Y(.79),Z(n*.88),k*.27,k*.26,.07*k,6,'#677060',0,.29)
  for(let i=0;i<3;i++) {
    box(.02,.10-i*.036,n*.9+i*.126,n*.64,.12+i*.01,.28,p.trim)
    for(const a of [-1,1]) box(a*n*.79,1.71,i*.58*n-.55*n,.24,.31,.3,p.trim)
  }
  for(const a of [-1,1]) {
    box(a*n*.58,1.71,n*.71,.3,.31,.24,p.trim)
    windowSlot(s,X(a*n*.59),Y(.99),Z(n*.789),k*.77)
    box(a*n*.67,.53,n*.852,.17,.1,.045,'#bcb18f')
    windowSlot(s,X(n*.909),Y(1.03),Z(a*.47*n),k*.72,true)
    // 悬幡使用燕尾剪口。
    const fc=red?'#d96942':'#378c81', xx=X(a*n*.57), yy=Y(1.55), zz=Z(n*.849)
    s.quad([xx-.11*k,yy,zz],[xx+.11*k,yy,zz],[xx+.11*k,yy-.34*k,zz],[xx-.11*k,yy-.34*k,zz],fc)
    s.tri([xx-.11*k,yy-.34*k,zz],[xx,yy-.28*k,zz],[xx-.11*k,yy-.47*k,zz],fc)
    s.tri([xx+.11*k,yy-.34*k,zz],[xx,yy-.28*k,zz],[xx+.11*k,yy-.47*k,zz],fc)
  }
  if(main) {
    box(-.13,2.04,-.14,1.23,.96,1.16,p.stone)
    box(-.13,2.48,-.14,1.32,.13,1.26,p.trim)
    box(-.13,2.62,-.14,1.18,.19,1.13,p.stone)
    for(const d of [-.38,.14]) windowSlot(s,X(d),Y(2.1),Z(.455),k*.83)
    s.frustum(X(-.13),Y(2.95),Z(-.14),1.09*k,.41*k,.64*k,4,roof,Math.PI/4)
    s.frustum(X(-.13),Y(3.36),Z(-.14),.53*k,.045*k,.42*k,4,roof2,Math.PI/4)
    flag(s,X(-.13),Y(3.55),Z(-.14),k*1.04,red,1)
    for(const a of [-1,1]) {
      const xx=X(a*.94),zz=Z(-.60)
      s.frustum(xx,Y(1.12),zz,.32*k,.31*k,2.09*k,8,p.stone)
      s.frustum(xx,Y(2.16),zz,.38*k,.38*k,.18*k,8,p.trim)
      s.frustum(xx,Y(2.55),zz,.47*k,.045*k,.63*k,8,roof)
      s.gem(xx,Y(2.91),zz,.054*k,.094*k,.054*k,'#edbb6e')
    }
  } else {
    box(0,1.87,-.04,.74,.67,.77,p.stone)
    windowSlot(s,X(0),Y(1.87),Z(.35),k*.75)
    s.frustum(x,Y(2.21),Z(-.04),.79*k,.72*k,.12*k,4,p.trim,Math.PI/4)
    s.frustum(x,Y(2.57),Z(-.04),.81*k,.04*k,.64*k,4,roof,Math.PI/4)
    flag(s,x,Y(2.88),Z(-.04),k*.69,red,1)
  }
}
function bridge(s:S,a:P,b:P,w:number,p:Pal,stone=false) {
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len
  const cx=-uz,cz=ux, rot=Math.atan2(dx,dz),steps=Math.max(5,Math.ceil(len/.37))
  const deck=(t:number)=>a[1]+(b[1]-a[1])*t+.14*Math.sin(Math.PI*t)
  const pt=(t:number,across:number,add:number):P=>[a[0]+dx*t+cx*across,deck(t)+add,a[2]+dz*t+cz*across]
  for(const side of [-1,1]) {
    const mid=pt(.5,side*w*.45,-.22)
    s.box(...mid,.17,.35,len,stone?p.rock[2]:'#705749',rot)
  }
  for(let i=0;i<steps;i++){
    const t=(i+.5)/steps
    s.box(...pt(t,0,0),w,.14,len/steps*.965,stone?(i%3?p.stone:p.trim):['#caa06c','#b58b60','#d6ad7c','#ad8158'][i%4],rot)
  }
  const count=Math.max(3,Math.ceil(len/1.4))
  for(const side of [-1,1]) {
    for(let i=0;i<=count;i++) {
      const t=i/count
      s.box(...pt(t,side*w*.49,.26),.12,.66,.14,'#785d49',rot)
      s.box(...pt(t,side*w*.49,.59),.16,.09,.17,'#e0bb82',rot)
    }
    s.box(...pt(.5,side*w*.49,.43),.068,.088,len,'#b08a60',rot)
  }
}

function falls(s:S,x:number,z:number,w:number,h:number,p:Pal) {
  for(let i=0;i<6;i++) {
    const xx=x+w*(i/6-.5),width=w/6
    const col=[p.water,p.foam,'#8dd7c2',p.water,p.foam,p.water][i]
    s.quad([xx,.038,z-.45],[xx+width,.038,z-.45],[xx+width,-.03,z],[xx,-.03,z],col)
    s.quad([xx,-.03,z],[xx+width,-.03,z],[xx+width*.87,-h*(.85+i%3*.06),z+.16],[xx+.02,-h*(.86+i%3*.06),z+.18],col)
  }
  for(let i=0;i<5;i++) s.gem(x+(i-2)*w*.22,-h*.91,z+.15, .13,.26,.15,p.foam,i)
}

function monument(s:S,x:number,z:number,p:Pal,theme:number,r:Roll,k=1) {
  if(theme===0) {
    s.gem(x,.78*k,z,.43*k,.92*k,.32*k,p.rock[2],r())
    s.box(x,.77*k,z+.27*k,.08*k,.32*k,.05*k,p.foam)
  } else if(theme===1) {
    for(let i=0;i<4;i++) s.box(x,(.17+i*.26)*k,z,(1.6-i*.23)*k,.33*k,(1.4-i*.21)*k,p.stone)
    s.frustum(x,1.42*k,z,.48*k,.08*k,.89*k,4,p.trim,Math.PI/4)
  } else if(theme===2||theme===5) {
    for(let i=0;i<3;i++) {
      const h=k*(1.65-.37*i),xx=x+(i-1)*.39*k,zz=z-(i%2)*.27*k
      s.frustum(xx,h*.38,zz,.28*k,.19*k,h*.76,5,p.rock[(i+1)%3],i)
      s.frustum(xx,h*.87,zz,.2*k,.001,h*.27,5,theme===2?'#e69751':'#bea8d0',i)
    }
  } else if(theme===3) {
    for(let i=0;i<4;i++) s.gem(x+(i-1.5)*.31*k,(.58+i%2*.21)*k,z+(i%2)*.23*k,.26*k,(.71+i%2*.27)*k,.28*k,i%2?p.foam:'#8fcedd',i)
  } else {
    s.frustum(x,.58*k,z,.46*k,.39*k,1.15*k,6,p.trim)
    s.gem(x,1.52*k,z,.39*k,.61*k,.37*k,p.water)
    s.frustum(x,.22*k,z,.62*k,.6*k,.24*k,6,p.stone)
  }
}
export function lobbyLand(p:Pal,theme:number) {
  const s=new S(),r=stream(7809+theme*75)
  // 主堡、前哨和林岛分别有独立的岩层轮廓与桥头。
  island(s,2.9,-.55,4.15,3.2,3.45,0,p,r,24)
  island(s,-3.55,1.33,2.65,2.02,2.65,0,p,r,18)
  island(s,.34,-5.26,2.21,1.67,2.1,0,p,r,17)
  const decor:S=s
  fort(s,3.38,.035,-1.23,1.31,p,false,true)
  fort(s,-3.96,.04,1.31,.83,p,true,false)
  // 庭院和进堡的小径。
  for(let i=0;i<17;i++) {
    const t=i/16
    s.oval(3.48-t*3+.12*Math.sin(t*6),.029,.03+t*.8,.31+r()*.17,.15+r()*.09,i%3?p.dirt:p.turf,7)
  }
  bridge(s,[-1.65,.04,1.53],[.22,.04,.94],1.07,p)
  bridge(s,[.14,.04,-3.92],[1.27,.04,-2.75],.78,p)
  tree(s,.10,0,-5.44,2.5,p,r);tree(s,-.83,0,-5.39,1.81,p,r)
  tree(s,1.03,0,-5.42,1.6,p,r,true)
  for(const [x,z,h] of [[.08,-1.45,2],[.68,-1.87,2.36],[5.69,-.82,2.37],[5.67,.19,1.72],[4.87,1.08,1.54],[-5.08,1.48,1.64],[-4.86,.59,2.18],[-3.09,.28,1.5],[2.22,-2.8,2.1]])
    tree(s,x,0,z,h,p,r,r()>.76)
  // 比主堡矮的角楼在远景中保留城墙的轮廓。
  for(let i=0;i<5;i++) {
    s.box(4.08+i*.22,.37,-2.52,.27,.7,.32,p.stone)
    if(i%2===0) s.box(4.08+i*.22,.77,-2.52,.18,.17,.32,p.trim)
  }
  for(let i=0;i<36;i++) {
    const a=r()*TAU,rad=.7+r()*.17
    detail(s,2.9+Math.cos(a)*3.8*rad,0,-.55+Math.sin(a)*2.8*rad,.55+r()*.57,p,r)
  }
  falls(s,3.9,2.18,.67,3.12,p);falls(s,-3.20,3.10,.31,1.95,p)
  monument(s,1.67,.71,p,theme,r,.66)
  for(const [x,y,z,k] of [[7.6,-1,-4.5,1.04],[-7.65,-1,-4.2,1.25],[7.2,-2,3.05,.48],[-3.2,-2,4.8,.38],[1.75,-2.5,3.65,.44]]) {
    island(s,x,z,k,k*.71,k*1.3,y,p,r,9)
    if(k>1) tree(s,x,y,z,k*1.16,p,r)
  }
  return decor.mesh()
}

const blend=(a:string,b:string,t:number)=>'#'+new T.Color(a).lerp(new T.Color(b),t).getHexString()
function iPathColor(p:Pal,r:Roll,stone=false) {
  return blend(p.dirt,stone?p.trim:p.moss,stone?.22+r()*.15:.28+r()*.08)
}
export function battleLand(p:Pal,theme:number) {
  const s=new S(),r=stream(165+theme*456)
  const W=RULES.width,H=RULES.height,R=RULES.riverY,RH=RULES.riverHalfWidth
  for(const [lo,hi] of [[-.68,R-RH],[R+RH,H+.68]]) {
    s.box(W/2,-.53,(lo+hi)/2,W+1.4,1.01,hi-lo,p.moss)
    s.box(W/2,-.10,(lo+hi)/2,W+1.37,.2,hi-lo,p.grass)
    for(let i=0;i<145;i++) {
      const x=r()*W,y=lo+.26+r()*(hi-lo-.52),rad=.12+r()*.32
      s.oval(x,.012,y,rad,rad*(.28+r()*.3),i%3?p.turf:p.moss,5)
    }
    for(const x of RULES.bridgeXs) {
      const start=lo<R?2:lo,end=lo<R?hi:H-2
      let prevY=start,prevX=x,prevWidth=.96
      for(let y=start+.62;y<=end+.62;y+=.62) {
        const nextY=Math.min(y,end)
        const nextX=x+Math.sin(nextY*.5+x)*.10,ww=.91+r()*.17
        const color=iPathColor(p,r)
        s.quad([prevX-prevWidth,.021,prevY],[nextX-ww,.021,nextY],[nextX+ww,.021,nextY],[prevX+prevWidth,.021,prevY],color)
        for(let stone=0;stone<3;stone++){
          const sx=nextX+(stone-1)*.53+(r()-.5)*.14
          s.oval(sx,.032,(prevY+nextY)*.5+(r()-.5)*.16,.24+r()*.085,.13+r()*.06,iPathColor(p,r,true),6)
        }
        prevY=nextY;prevX=nextX;prevWidth=ww
        if(nextY===end)break
      }
    }
    for(let z=lo+.65;z<hi-.3;z+=1.02) {
      for(const edge of [-1,W+1]) {
        const xx=edge+(r()-.5)*.53
        s.gem(xx,-.73,z,.68+r()*.48,1.27+r()*.61,.73+r()*.39,choose(p.rock,r),r()*3)
        if(r()>.28) detail(s,xx*.985,0,z,.79+r()*.54,p,r)
        if(r()>.51) tree(s,xx+(xx<0?-.47:.47),-.04,z,1.3+r()*1.45,p,r,r()>.77)
      }
    }
    for(const edge of [lo,hi]) {
      for(let x=-.26;x<W+.3;x+=.49+r()*.41) {
        if(RULES.bridgeXs.some(v=>Math.abs(v-x)<RULES.bridgeHalfWidth+.48)) continue
        s.gem(x,-.13,edge,.37+r()*.46,.25+r()*.21,.33+r()*.25,choose(p.rock,r),r()*4)
        if(r()>.55) detail(s,x,0,edge+(lo===edge?.3:-.3),.78,p,r)
      }
    }
  }
  s.box(W/2,-.42,R,W+3,.16,RH*2+.85,p.water)
  for(let i=0;i<102;i++) {
    const x=-1+r()*(W+2),z=R+(r()-.5)*1.9
    s.oval(x,-.327,z,.11+r()*.46,.012+r()*.035,i%3?p.foam:p.rock[2],5)
  }
  for(const x of RULES.bridgeXs) bridge(s,[x,.075,R-RH-.25],[x,.075,R+RH+.25],RULES.bridgeHalfWidth*2,p)
  for(const x of [-.21,W+.39]) for(const z of [3.7,11.5,21,27.8])
    monument(s,x,z,p,theme,r,.65+r()*.45)
  for(const z of [-1.17,H+1.16]) for(let x=-1;x<W+1;x+=1.15+r()*.67) {
    tree(s,x,-.19,z,1.67+r()*1.34,p,r,r()>.65)
  }
  // 外沿山岛低于可操作地面；横屏可见完整剪影，手机只保留边缘。
  const distant:Pal={...p,grass:blend(p.grass,p.fog,.42),turf:blend(p.turf,p.fog,.4),
    pine:blend(p.pine,p.fog,.42),leaf:blend(p.leaf,p.fog,.44),rock:p.rock.map(v=>blend(v,p.fog,.4))}
  for(const sign of [-1,1]){
    const edge=sign>0?W:0
    for(const [offset,zz,k,hh] of [[6,4,3.8,-4.2],[8.8,18,4.35,-5.2],[5.7,29,2.7,-4.3],[16.6,9,4.3,-6.5],[20.3,24,5.1,-7.1]]){
      const xx=edge+sign*offset
      island(s,xx,zz,k,k*.76,k*.98,hh,distant,r,13)
      for(let i=0;i<7;i++) {
        const aa=r()*TAU,rr=Math.sqrt(r())*k*.66
        tree(s,xx+Math.cos(aa)*rr,hh,zz+Math.sin(aa)*rr*.72,1.52+r()*1.61,distant,r,i%4===0)
      }
      for(let j=0;j<5;j++)detail(s,xx+(r()-.5)*k,hh,zz+(r()-.5)*k*.65,.73+r()*.64,distant,r)
    }
  }
  return s.mesh()
}

export function keepMeshes(p:Pal) {
  const result:T.Mesh[]=[]
  for(const side of [0,1]) for(const tower of ['main','left','right']) {
    const main=tower==='main', d=main?RULES.mainTower:RULES.sideTower
    const x=tower==='right'?RULES.width-d.x:d.x,z=side?RULES.height-d.y:d.y
    const s=new S()
    fort(s,0,0,0,main?1.03:.88,p,side===1,main)
    const m=s.mesh()
    m.position.set(x,0,z)
    if(side===0) m.rotation.y=Math.PI
    m.userData.key=side+'-'+tower; result.push(m)
  }
  return result
}
