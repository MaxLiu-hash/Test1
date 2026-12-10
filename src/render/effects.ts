import type { GameEvent } from '../sim/types'
import { CARD_BY_ID } from '../data'
import type { Project } from './software'

interface Particle {ev:GameEvent|null; t:number; life:number}
const capacity=240
export class Effects {
  private pool:Particle[]=Array.from({length:capacity},()=>({ev:null,t:0,life:0}))
  private cursor=0
  private labels=new Map<string,HTMLCanvasElement>()
  private label(text:string,positive:boolean) {
    const key=(positive?'+':'-')+text
    const hit=this.labels.get(key);if(hit)return hit
    // 缓存描边字形，交锋最密集时无需重复排版、描边和栅格化。
    if(this.labels.size>=240)this.labels.delete(this.labels.keys().next().value!)
    const canvas=document.createElement('canvas');canvas.width=98;canvas.height=32
    const c=canvas.getContext('2d')!
    c.font='bold 24px sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.lineWidth=4;c.strokeStyle='#273d36';c.fillStyle=positive?'#a1f4bd':'#ffe7bd'
    c.strokeText(text,49,16);c.fillText(text,49,16)
    this.labels.set(key,canvas);return canvas
  }
  push(events:GameEvent[],numbers:boolean) {
    for(const e of events){
      if((e.type==='damage'||e.type==='heal')&&!numbers)continue
      if(e.type==='attack'&&e.toX!==undefined&&Math.hypot(e.toX-e.x,(e.toY??e.y)-e.y)<1.5) continue
      const q=this.pool[this.cursor++%capacity]
      const spell=CARD_BY_ID[e.cardId||'']?.spell
      q.ev=e;q.t=0
      q.life=e.type==='collapse'?1.02:e.type==='crown'?1.12:e.type==='poison'?1.35:e.type==='spell'&&spell?.poison?Math.min(4,spell.duration??2):e.type==='freeze'?.75:e.type==='attack'?.23:e.type==='damage'||e.type==='heal'?.58:.41
    }
  }
  paint(c:CanvasRenderingContext2D,dt:number,project:Project,unit:number,w:number,h:number,low:boolean) {
    for(const q of this.pool) {
      if(!q.ev)continue
      const e=q.ev
      q.t+=dt
      if(q.t>=q.life){q.ev=null;continue}
      const k=q.t/q.life, x=e.x,z=e.y,def=CARD_BY_ID[e.cardId||'']
      const p=project(x,.24,z),phase=e.id??e.tick
      c.save()
      const color=e.side?'#ffad77':'#b8fff0'
      if(e.type==='attack'&&e.toX!==undefined&&e.toY!==undefined) {
        const at=(v:number)=>project(x+(e.toX!-x)*v,.77+Math.sin(Math.PI*v)*.55,z+(e.toY!-z)*v)
        const a=at(Math.max(0,k-.24)),b=at(k)
        c.strokeStyle=color;c.lineWidth=1.8;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()
        c.fillStyle='#ffedc4';c.beginPath();c.arc(b.x,b.y,Math.max(1.4,unit*.08),0,Math.PI*2);c.fill()
      } else if(e.type==='damage'||e.type==='heal') {
        const from=project(x,1.2,z)
        c.globalAlpha=Math.min(1,(1-k)*3)
        const font=Math.max(10,Math.min(15,unit*.54)),scale=font/24
        const txt=(e.type==='heal'?'+':'−')+Math.round(e.amount||0)
        const xx=from.x+Math.sin(phase*29)*unit*.26,yy=from.y-k*unit
        const stamp=this.label(txt,e.type==='heal')
        c.drawImage(stamp,xx-stamp.width*scale/2,yy-stamp.height*scale*.76,stamp.width*scale,stamp.height*scale)
      } else if(e.type==='crown') {
        const endX=w*(e.side?.74:.26),endY=4
        const xx=p.x+(endX-p.x)*k,yy=p.y+(endY-p.y)*k-Math.sin(k*Math.PI)*h*.16
        c.translate(xx,yy);const size=unit*(.72+.42*Math.sin(k*Math.PI));c.scale(size,size)
        c.fillStyle='#edbd60';c.strokeStyle='#8b6442';c.lineWidth=.08
        c.beginPath();c.moveTo(-.52,-.27);c.lineTo(-.23,-.06);c.lineTo(0,-.50);c.lineTo(.22,-.08);c.lineTo(.53,-.29);c.lineTo(.39,.3);c.lineTo(-.39,.3);c.closePath();c.fill();c.stroke()
      } else if(e.type==='collapse'||e.type==='death') {
        const n=e.type==='collapse'?(low?11:19):5
        for(let i=0;i<n;i++) {
          const a=i*2.399+phase*.45,rad=(.45+(i%4)*.22)*k*(e.type==='collapse'?2.15:.53)
          const v=project(x+Math.cos(a)*rad,.12+Math.sin(k*Math.PI)*(e.type==='collapse'?1.6:.53),z+Math.sin(a)*rad)
          c.globalAlpha=1-k;c.fillStyle=i%3===0?'#e9d8ac':i%3===1?'#9c9277':'#c1aa83'
          c.save();c.translate(v.x,v.y);c.rotate(a+k*4);const sz=unit*(e.type==='collapse'?.17:.087)*(1-k*.45);c.fillRect(-sz,-sz,sz*2,sz*1.6);c.restore()
        }
      } else {
        const spell=def?.spell,poison=e.type==='poison'||spell?.poison,ice=e.type==='freeze'||spell?.freeze
        const tint=poison?'#98ba73':ice?'#b9eef4':spell?.heal?'#99e8ba':spell?.damage?'#f6b571':color
        const radius=spell?.radius??(e.type==='poison'?1.55:e.type==='freeze'?.67:.57)
        const rad=unit*radius*(.44+.56*Math.min(1,k*2.7))
        c.globalAlpha=(1-k)*.68;c.strokeStyle=tint;c.fillStyle=tint;c.lineWidth=Math.max(1.2,unit*.064)
        c.beginPath();c.ellipse(p.x,p.y,rad,rad*.82,0,0,Math.PI*2);c.stroke()
        c.globalAlpha=(1-k)*.15;c.fill()
        const count=low?4:9
        for(let i=0;i<count;i++) {
          const a=i*2.4+phase
          const xx=p.x+Math.cos(a)*rad*(poison?.67:.92),yy=p.y+Math.sin(a)*rad*.7-k*unit*.45
          c.globalAlpha=(1-k)*(poison?.17:.68);c.fillStyle=tint
          if(ice){c.beginPath();c.moveTo(xx,yy-unit*.24);c.lineTo(xx+unit*.09,yy);c.lineTo(xx,yy+unit*.15);c.lineTo(xx-unit*.07,yy);c.closePath();c.fill()}
          else{c.beginPath();c.arc(xx,yy,Math.max(1,unit*(poison?.36:.073)*(1-k*.45)),0,Math.PI*2);c.fill()}
        }
      }
      c.restore()
    }
  }
}
