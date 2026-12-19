/**
 * Transfer pazarlığı: kulüp ve oyuncu tarafının değerlendirmesi. Mevcut transfer merkezi akışını genişletir:
 * sonraki satıştan pay, takas, başarı ve maç başı bonusları, forma süresi beklentisi.
 */
import type {Career,Player} from "./engine";
import type {Management,ManagedCareer} from "./management";
import {configure,management} from "./management";
import {squadStatus,expectedMinutes} from "./relations";
import type {SquadStatus} from "./relations";
import {personalityOf} from "./personality";

export const playingTimeOptions:SquadStatus[]=["Yıldız","İlk 11","Rotasyon","Yedek","Genç"];
const statusRank:Record<SquadStatus,number>={"Yıldız":4,"İlk 11":3,"Rotasyon":2,"Genç":1,"Yedek":0};

/** Takas oyuncusunun satıcı kulüp için değeri: ihtiyaç duyduğu mevkiyse daha değerli. */
export function swapValue(c:Career,sellerId:number,swap:Player|undefined){
  if(!swap)return 0;
  const depth=c.players.filter(p=>p.clubId===sellerId&&p.position===swap.position&&!p.retired).length;
  const club=c.clubs.find(x=>x.id===sellerId);
  const quality=swap.ability>=(club?.strength??60)-3?1:.6;
  return Math.round(Math.max(10000,swap.value)*(depth<4?.9:.7)*quality);
}
/** Sonraki satıştan payın satıcı için beklenen değeri (genç ve gelişime açık oyuncuda daha yüksek). */
export function sellOnValue(p:Player,pct:number){
  const age=p.age||25, growth=age<=21?.7:age<=24?.45:.2;
  return Math.round(Math.max(10000,p.value)*pct/100*growth*1.4);
}
/** Kulüp tarafı: teklifin satıcıya etkin değeri (bonservis + takas + satıştan pay − taksit indirimi). */
export function clubOfferValue(c:Career,p:Player,fee:number,installments:number,sellOn:number,swap?:Player){
  const discount=(installments-1)*.015*fee;
  return fee-discount+swapValue(c,p.clubId,swap)+sellOnValue(p,sellOn);
}

/**
 * Oyuncu tarafı: forma süresi beklentisi. Söz verilen statü, oyuncunun yeni takımdaki gerçek sırasından yüksekse
 * şimdilik ilgiyi artırır ama sonradan tutulması gereken bir sözdür; kendi statüsünden düşük teklif ilgiyi düşürür.
 */
export function playingTimeEffect(c:Career,p:Player,promised:SquadStatus){
  const squad=[...c.players.filter(x=>x.clubId===c.clubId&&!x.retired),{...p,clubId:c.clubId}];
  const realistic=squadStatus(squad,{...p,clubId:c.clubId});
  const diff=statusRank[promised]-statusRank[realistic];
  const t=personalityOf(p);
  return {realistic,effect:diff>=0?Math.min(8,diff*3):Math.max(-25,diff*(6+t.ambition/3))};
}
/** Başarı/maç başı bonusları oyuncunun ilgisini sınırlı ölçüde artırır. */
export function bonusEffect(wage:number,appearance:number,success:number){
  return Math.min(8,(appearance/Math.max(1,wage))*10+(success/Math.max(1,wage*20))*6);
}

export interface Extras {sellOn:number;swapId?:number;appearanceBonus:number;successBonus:number;playingTime?:SquadStatus}
/**
 * Transfer tamamlandıktan sonra ek maddeleri uygular: takas oyuncusu satıcıya geçer, satıştan pay kaydedilir,
 * bonuslar sözleşmeye yazılır, forma süresi sözü verilen sözler listesine eklenir ve takip edilir.
 */
export function applyExtras(c:ManagedCareer,playerId:number,sellerId:number,extras:Extras):ManagedCareer{
  const m=management(c);
  const p=c.players.find(x=>x.id===playerId)!;
  let players=c.players;
  const patch:Partial<Management>={};
  if(extras.swapId!==undefined){
    const swap=c.players.find(x=>x.id===extras.swapId&&x.clubId===c.clubId);
    if(swap){
      players=players.map(x=>x.id===swap.id?{...x,clubId:sellerId,shirtNumber:undefined}:x);
      const contracts={...m.contracts};delete contracts[swap.id];
      patch.contracts=contracts;patch.lineup=m.lineup.filter(id=>id!==swap.id);
      patch.news=[`${swap.name} takas kapsamında ${c.clubs.find(x=>x.id===sellerId)?.name} kulübüne gitti.`,...(m.news??[])];
    }
  }
  if(extras.sellOn>0)patch.sellOn={...m.sellOn,[playerId]:{club:sellerId,pct:extras.sellOn}};
  if(extras.appearanceBonus||extras.successBonus)patch.bonuses={...m.bonuses,[playerId]:{appearance:extras.appearanceBonus,success:extras.successBonus}};
  if(extras.playingTime&&extras.playingTime!=="Yedek"){
    const week=(m.financeWeek??0);
    const minutes=Math.round(expectedMinutes[extras.playingTime]*.6*8);
    patch.promises=[...(m.promises??[]),{id:week*1000+playerId%1000+300,player:playerId,kind:"forma",made:week,due:week+8,minutes,status:"açık",
      text:`${p.name}'a transfer görüşmesinde “${extras.playingTime}” statüsü sözü verildi (8 haftada en az ${minutes} dk).`}];
  }
  return configure({...c,players},patch);
}
/** Satışta önceki kulübe sonraki satıştan pay ödenir. */
export function sellOnDue(m:Pick<Management,"sellOn">,playerId:number,fee:number){
  const deal=m.sellOn?.[playerId];
  return deal?{club:deal.club,amount:Math.round(fee*deal.pct/100)}:undefined;
}
