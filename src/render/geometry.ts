import * as T from 'three'

export type P = [number, number, number]
export type Color = string | number
export function stream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const geoCache = new Map<string, T.BufferGeometry>()
const colorCache = new Map<Color, T.Color>()
function linear(color: Color) {
  if (!colorCache.has(color)) colorCache.set(color, new T.Color(color))
  return colorCache.get(color)!
}
const temp = new T.Vector3(), rot = new T.Quaternion(), matrix = new T.Matrix4()
const size = new T.Vector3(), euler = new T.Euler(), offset = new T.Vector3()

/** 静态景物按材质合批。顶点颜色保留每块砖、每个岩面的色差。 */
export class Sculpture {
  positions: number[] = []
  colors: number[] = []
  tri(a: P, b: P, c: P, color: Color) {
    this.positions.push(...a, ...b, ...c)
    const k = linear(color)
    for (let i=0;i<3;i++) this.colors.push(k.r,k.g,k.b)
  }
  quad(a:P,b:P,c:P,d:P,col:Color) {
    this.tri(a,b,c,col); this.tri(a,c,d,col)
  }
  part(key: string, make: () => T.BufferGeometry, x:number,y:number,z:number,
       w:number,h:number,d:number, color:Color, rx=0, ry=0, rz=0) {
    let g=geoCache.get(key)
    if (!g) {
      const raw=make()
      g=raw.index ? raw.toNonIndexed() : raw
      geoCache.set(key,g)
      if(g!==raw) raw.dispose()
    }
    rot.setFromEuler(euler.set(rx,ry,rz))
    matrix.compose(offset.set(x,y,z),rot,size.set(w,h,d))
    const pos=g.getAttribute('position'), col=linear(color)
    for(let i=0;i<pos.count;i++) {
      temp.fromBufferAttribute(pos,i).applyMatrix4(matrix)
      this.positions.push(temp.x,temp.y,temp.z); this.colors.push(col.r,col.g,col.b)
    }
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:Color,ry=0,rx=0,rz=0) {
    this.part('box',()=>new T.BoxGeometry(),x,y,z,w,h,d,c,rx,ry,rz)
  }
  frustum(x:number,y:number,z:number,bottom:number,top:number,h:number,n:number,c:Color,ry=0,stretch=1) {
    this.part('ring'+n+'-'+(top/bottom).toFixed(4),()=>new T.CylinderGeometry(top/bottom,1,1,n,1),x,y,z,bottom,h,bottom*stretch,c,0,ry)
  }
  gem(x:number,y:number,z:number,w:number,h:number,d:number,c:Color,ry=0) {
    this.part('ico',()=>new T.IcosahedronGeometry(1,0),x,y,z,w,h,d,c,0,ry)
  }
  oval(x:number,y:number,z:number,w:number,d:number,c:Color,n=12) {
    for(let i=0;i<n;i++) {
      const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n
      this.tri([x,y,z],[x+Math.cos(b)*w,y,z+Math.sin(b)*d],[x+Math.cos(a)*w,y,z+Math.sin(a)*d],c)
    }
  }
  mesh() {
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    return new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}))
  }
}
export interface Palette {
  grass:string; turf:string; moss:string; pine:string; leaf:string; bush:string; rock:string[];
  stone:string; trim:string; roof:string; water:string; foam:string; dirt:string; sky:string[]; fog:string; sun:string
}
export const palettes:Palette[]=[
  {grass:'#8bbf68',turf:'#b2d080',moss:'#649856',pine:'#245e50',leaf:'#4ca675',bush:'#96ba5f',rock:['#3c605b','#54776a','#709078','#4a645e','#345650'],stone:'#dfd3a9',trim:'#f3e4c0',roof:'#286a68',water:'#46bbaa',foam:'#a5f0cd',dirt:'#c5be88',sky:['#365f69','#84b5ac','#b8cfaa'],fog:'#74a49b',sun:'#fff1ce'},
  {grass:'#d3a558',turf:'#edc47a',moss:'#ae8145',pine:'#41795a',leaf:'#75a663',bush:'#c1b455',rock:['#7c5747','#a27455','#b98c5e','#805947','#694c46'],stone:'#dda566',trim:'#f4d497',roof:'#548c83',water:'#559c94',foam:'#a7e1c4',dirt:'#f1d396',sky:['#7d99a0','#ccb48f','#e2c99d'],fog:'#b6a58d',sun:'#ffe5ad'},
  {grass:'#625451',turf:'#876549',moss:'#745b43',pine:'#403b3d',leaf:'#805c46',bush:'#b9794c',rock:['#352f37','#4f4446','#5e4d47','#41343a','#372f37'],stone:'#987d70',trim:'#b69c7a',roof:'#493c46',water:'#da6041',foam:'#ffc462',dirt:'#ac8166',sky:['#3b3a4a','#835c5b','#b38b69'],fog:'#906d65',sun:'#ffd2a4'},
  {grass:'#b2d6dc',turf:'#e9eff0',moss:'#94bcc8',pine:'#3b6178',leaf:'#7baab6',bush:'#b3c9da',rock:['#4c627b','#687f98','#a4b0c0','#566e89','#435b74'],stone:'#9caec0',trim:'#d8e1e6',roof:'#446381',water:'#56a8bd',foam:'#daeff4',dirt:'#c3d6d6',sky:['#1e304e','#405d79','#728eab'],fog:'#5d758b',sun:'#e1ebfd'},
  {grass:'#9ed3a2',turf:'#cbe6b8',moss:'#80b997',pine:'#4e817f',leaf:'#7dbbaa',bush:'#c0cc83',rock:['#688489','#849c9e','#a5b6a4','#70878d','#596e7c'],stone:'#d7d8bd',trim:'#f5ecd6',roof:'#5c9aa1',water:'#77cfc7',foam:'#e0f3cd',dirt:'#e0d5ae',sky:['#66a7bd','#9fcbd2','#d8dfc5'],fog:'#a9cbd0',sun:'#fff3d6'},
  {grass:'#6e727c',turf:'#8c8490',moss:'#525c65',pine:'#383f57',leaf:'#73627d',bush:'#938795',rock:['#383947','#4a4959','#65616d','#434252','#343745'],stone:'#898da4',trim:'#c9c5c0',roof:'#463e60',water:'#7662a0',foam:'#bfb1e4',dirt:'#aba09c',sky:['#373249','#67627d','#958b99'],fog:'#736c85',sun:'#f3d6dd'}
]
