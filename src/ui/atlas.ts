/** 等高线来自连续的三角函数高度场。按单元插值出等高段，不使用外部贴图。 */
export function atlasContours(){
  const w=1050,h=560,cell=14
  const hgt=(x:number,y:number)=>Math.sin(x/90+y/170)*.7+Math.cos(y/74-x/205)*.63+Math.sin(x/110+y/61)*.33+Math.sin(x/39-y/48)*.08
  const geometry:string[]=[]
  for(let level=-1.75;level<1.76;level+=.135){
    let path=''
    for(let y=0;y<h;y+=cell)for(let x=0;x<w;x+=cell){
      const pts=[[x,y],[x+cell,y],[x+cell,y+cell],[x,y+cell]],hits:string[]=[]
      for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4],v=hgt(a[0],a[1]),q=hgt(b[0],b[1]);if((v>=level)===(q>=level))continue
        const t=(level-v)/(q-v);hits.push(`${(a[0]+t*(b[0]-a[0])).toFixed(1)} ${(a[1]+t*(b[1]-a[1])).toFixed(1)}`)}
      for(let i=0;i<hits.length-1;i+=2)path+='M'+hits[i]+'L'+hits[i+1]
    }
    geometry.push('<path d="'+path+'"/>')
  }
  return '<svg viewBox="0 0 1050 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g stroke="currentColor" stroke-width=".85" fill="none">'+geometry.join('')+'</g></svg>'
}
