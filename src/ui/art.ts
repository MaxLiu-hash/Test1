import { inks, landscape, scratches, rimBand, type Ink } from './artDrawing';
import { ranger, shieldGuard, spears, stag, winged } from './artPortraits';
import { spell, building } from './artRelics';
import { packBeast, machine, mystic } from './artTravelers';

type Draw = (ink:Ink,id:string)=>string;
interface Plate { id:string; palette:number; draw:Draw; }
const plate=(id:string,palette:number,draw:Draw):Plate=>({id,palette,draw});

const plates=[
  plate('sail-guard',0,c=>shieldGuard(c)), plate('reed-bolts',1,c=>ranger(c)),
  plate('ember-vessel',4,spell), plate('moss-rider',6,stag),
  plate('sedge-spears',3,c=>spears(c)), plate('lamp-moths',7,c=>winged(c,'moth')),
  plate('twist-tower',6,building), plate('rain-chime',3,spell),

  plate('dune-fan',1,c=>mystic(c,'fan')), plate('salt-lancer',5,c=>spears(c,1)),
  plate('jar-caravan',6,c=>packBeast(c,false)), plate('sun-finch',1,c=>winged(c,'finch')),
  plate('glass-rain',2,spell), plate('ochre-bind',1,spell), plate('echo-kiln',4,building),

  plate('ember-ladle',4,c=>shieldGuard(c,1)), plate('kiln-slinger',6,c=>machine(c,false)),
  plate('copper-hounds',1,c=>packBeast(c,true)), plate('cinder-distiller',7,c=>mystic(c,'perfume')),
  plate('rivet-mason',3,c=>mystic(c,'smith')), plate('slag-wheel',4,spell), plate('coal-bell',1,building),

  plate('rime-fur',5,c=>shieldGuard(c,2)), plate('snow-pin',5,c=>ranger(c,1)),
  plate('blue-kite',3,c=>winged(c,'kite')), plate('hoar-reeds',2,c=>spears(c,2)),
  plate('still-dial',5,spell), plate('aurora-loom',2,building),

  plate('sail-oracle',5,c=>mystic(c,'oracle')), plate('storm-ray',3,c=>winged(c,'ray')),
  plate('balloon-drum',1,c=>mystic(c,'drum')), plate('rain-awl',2,c=>mystic(c,'awl')),
  plate('gale-seeds',0,spell), plate('seed-well',6,building),

  plate('umber-cantor',7,c=>mystic(c,'cantor')), plate('dusk-hinge',7,c=>machine(c,true)),
  plate('violet-brood',2,c=>winged(c,'brood')), plate('thorn-mask',7,c=>mystic(c,'mask')),
  plate('ink-mire',7,spell), plate('thorn-organ',2,building)
];
const sheet=new Map(plates.map((item,index)=>[item.id,{...item,index}]));
const printed=new Map<string,string>();
let printNumber=0;

/** 原创矢量版画，手牌、收藏、升级面板共用同一张底画。 */
export function cardArt(id:string):string {
  const known=sheet.get(id)??sheet.get('sail-guard')!;
  const gradientId='sky-print-'+(++printNumber);
  const previous=printed.get(known.id);
  if(previous) return previous.replaceAll('__bridgeSky__',gradientId);
  const c=inks[known.palette];
  const painting='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" focusable="false">'+
    landscape(c,known.index,known.index)+known.draw(c,known.id)+scratches(c,known.index+1)+rimBand(c)+'</svg>';
  printed.set(known.id,painting);
  return painting.replaceAll('__bridgeSky__',gradientId);
}
