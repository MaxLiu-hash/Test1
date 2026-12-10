import { stream, type Palette } from './geometry'

/** 空景是按显示尺寸绘制的色带、山面和云层，无纹理下载。 */
export function sky(canvas:HTMLCanvasElement,w:number,h:number,p:Palette,arena:number,lobby:boolean) {
  const dpr=Math.min(devicePixelRatio||1,1.5)
  canvas.width=Math.max(1,Math.round(w*dpr)); canvas.height=Math.max(1,Math.round(h*dpr))
  const c=canvas.getContext('2d')
  if(!c) return
  c.scale(dpr,dpr)
  const sky=c.createLinearGradient(0,0,w*.32,h)
  const cs=arena===0?['#5e9695','#9ab7a1','#efbe89']:p.sky
  sky.addColorStop(0,cs[0]);sky.addColorStop(.54,cs[1]);sky.addColorStop(1,cs[2])
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  const r=stream(81021+arena*71)
  const sunx=w*.81,suny=h*.29
  const glow=c.createRadialGradient(sunx,suny,1,sunx,suny,h*1.38)
  glow.addColorStop(0,arena===3?'rgba(186,219,248,.52)':'rgba(255,226,169,.75)')
  glow.addColorStop(.45,'rgba(241,209,163,.21)');glow.addColorStop(1,'rgba(239,212,167,0)')
  c.fillStyle=glow;c.fillRect(0,0,w,h)
  {
    // 山脉先后排列，各自的三角背光面只占相邻山峰的半侧。
    const shades=arena===0?['#88aaa1','#739b91','#628e83','#49756b']: [p.sky[1],p.fog,p.rock[2],p.rock[1]]
    for(let layer=0;layer<4;layer++) {
      const base=h*((lobby?.47:.54)+layer*.13), amp=h*(.21-layer*.014),step=Math.max(w/20,h*.165)
      const pts:[number,number][]=[]
      for(let x=-step;x<=w+step;x+=step*(.65+r()*.8)) pts.push([x,base-(r()*.76+Math.sin(x/w*12+layer)*.22)*amp])
      c.fillStyle=shades[layer]; c.beginPath();c.moveTo(-step,h)
      for(const [x,y] of pts)c.lineTo(x,y)
      c.lineTo(w+step,h);c.closePath();c.fill()
      c.fillStyle='rgba(24,71,69,.11)'
      for(let i=1;i<pts.length-1;i++) {
        const [x,y]=pts[i], [nx,ny]=pts[i+1]
        if(pts[i-1][1]<y||ny<y)continue
        c.beginPath();c.moveTo(x,y);c.lineTo(nx,ny);c.lineTo(x+step*.18,base+amp*.62);c.fill()
      }
    }
    // 远处浮崖、城垣轮廓。
    for(let i=0;i<12;i++) {
      const x=r()*w,y=h*(.33+r()*.47),scale=(.024+r()*.042)*h
      c.fillStyle=i%3?'rgba(64,105,97,.35)':'rgba(47,86,84,.37)'
      c.beginPath();c.moveTo(x-scale*1.45,y);c.lineTo(x-scale*.9,y-scale*.12);c.lineTo(x+scale*1.09,y-scale*.15);c.lineTo(x+scale*1.35,y);c.lineTo(x+scale*.39,y+scale*.68);c.lineTo(x-scale*.22,y+scale*.97);c.fill()
      if(i%3===0) for(let j=0;j<3;j++) c.fillRect(x+(j-1)*scale*.3,y-scale*.4,scale*.16,scale*.46)
    }
  }
  // 长短不一的云带给斜俯视景深提供共同的地平面。
  for(let i=0;i<(lobby?32:18);i++){
    const x=r()*w,y=(i<12?.07+r()*.33:.51+r()*.48)*h
    const sz=(.035+r()*.14)*w,th=(.003+r()*.014)*h
    c.fillStyle=i<12?'rgba(255,242,203,.28)':'rgba(205,231,212,.22)'
    c.beginPath();c.moveTo(x-sz*.58,y)
    c.bezierCurveTo(x-sz*.3,y-th*.8,x-sz*.26,y-th*.1,x-sz*.12,y-th*.47)
    c.bezierCurveTo(x,y-th*1.35,x+sz*.04,y-th*.66,x+sz*.13,y-th*.72)
    c.bezierCurveTo(x+sz*.31,y-th*.63,x+sz*.28,y-th*.13,x+sz*.54,y)
    c.quadraticCurveTo(x+sz*.05,y+th*.39,x-sz*.58,y);c.fill()
  }
  if(arena===3||arena===5) {
    c.fillStyle='#d4e8ec'
    for(let i=0;i<45;i++) {const x=r()*w,y=r()*h*.46;const a=.45+r();c.beginPath();c.arc(x,y,a,0,2*Math.PI);c.fill()}
  }
}
