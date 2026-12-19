import type {Player} from "./engine";

export interface PerformanceEvidence {
  currentApps?: number;
  currentGoals?: number;
  currentAssists?: number;
  coveredAppearances?: number;
  coveredStarts?: number;
  coveredMinutes?: number;
  coveredCaptaincies?: number;
  priorLineupApps?: number;
  priorLineupMinutes?: number;
  priorCaptaincies?: number;
  careerApps?: number;
  recentApps?: number;
  recentGoals?: number;
  recentAssists?: number;
  seniorCaps?: number;
  careerRating?: number;
  marketEstimate?: number;
  marketSeason?: number;
  sources?: string[];
}

export const descriptions = {
  pace:"Hız", acceleration:"Hızlanma", shooting:"Şut", finishing:"Bitiricilik",
  passing:"Pas", longPassing:"Uzun pas", control:"Top kontrolü", dribbling:"Dripling",
  technique:"Teknik", creativity:"Yaratıcılık", strength:"Fiziksel güç", stamina:"Dayanıklılık",
  defending:"Defans", marking:"Markaj", tackling:"Top kapma", heading:"Hava topları",
  positioning:"Pozisyon alma", decisions:"Karar verme", composure:"Soğukkanlılık",
  leadership:"Liderlik", teamwork:"Takım oyunu", reflexes:"Refleks", goalkeeping:"Kalecilik",
  penalties:"Penaltı", freeKicks:"Frikik", corners:"Korner", weakFoot:"Zayıf ayak",agility:"Çeviklik",shotPower:"Şut gücü",longShots:"Uzak şut",vision:"Vizyon"
} as const;

export type Attribute=keyof typeof descriptions;
export type Attributes=Record<Attribute,number>;
const keys=Object.keys(descriptions) as Attribute[];
export const rating=(value:number)=>Math.round(Math.max(1,Math.min(99,value)));
const clamp=(value:number,low:number,high:number)=>Math.max(low,Math.min(high,value));

export function evidenceLevel(e:PerformanceEvidence={}){
  if(e.currentApps!==undefined||e.currentGoals!==undefined||e.currentAssists!==undefined)return "2026/27 kaynak verisiyle destekli tahmin";
  if(e.careerApps!==undefined||e.priorLineupApps!==undefined||e.seniorCaps||e.careerRating!==undefined||e.marketEstimate!==undefined)return "Kariyer ve kaynak göstergeleriyle destekli tahmin";
  return "Tahmini · Doğrulanmış bireysel performans yok";
}

export function evaluatePlayer(age:number,position:string,tier:number,e:PerformanceEvidence={}){
  const years=age||25;
  const market=e.marketEstimate;
  const league=[0,64,56,49,43,37,32][Math.min(6,Math.max(1,tier))];
  const ageCurve=years<23?(years-23)*.8:years>30?(years-30)*(position==="KL"?.6:1.05):0;
  const experience=Math.min(7,Math.log1p(Math.max(e.careerApps??0,e.priorLineupApps??0))*1.15);
  const caps=Math.min(7,Math.log1p(e.seniorCaps??0)*1.55);
  const games=e.currentApps??0;
  const involvement=Math.min(7,games*.32+(e.coveredStarts??0)*.09+(e.coveredMinutes??0)/1000);
  const production=((e.currentGoals??0)*(position==="FV"?1:1.45)+(e.currentAssists??0)*1.05)/(Math.max(games,6)+6);
  const historical=((e.recentGoals??0)+(e.recentAssists??0))/(Math.max(e.recentApps??0,15)+12);
  const output=position==="KL"?0:clamp(production*9+historical*5,0,10);
  const marketBase=market?clamp(53+Math.log2(market/200000)*4.2,35,96):undefined;
  const context=league+ageCurve+experience+involvement*.65+output*.65+caps*.8;
  const anchor=e.careerRating!==undefined?Math.max(45,e.careerRating):undefined;
  const ability=rating(marketBase===undefined
    ?anchor===undefined?context:context*.73+anchor*.27
    :marketBase*.70+context*.22+(anchor??marketBase)*.08+involvement*.32+output*.34+caps*.3);
  const growth=years<=22?Math.min(23,Math.max(8,(24-years)*2.1+involvement*.45+output*.55))
    :years<=26?Math.max(2,(27-years)*2.1+output*.55):Math.max(0,30-years)*.7;
  const potential=rating(ability+growth);
  return {ability,potential,ratingVersion:1 as const,
    value:marketValue({ability,potential,age,performance:e}),performance:e};
}

const defaults:Record<string,Partial<Record<Attribute,number>>>={
  KL:{pace:-24,acceleration:-19,shooting:-37,finishing:-40,passing:-7,longPassing:1,control:-15,dribbling:-34,
    technique:-15,creativity:-22,strength:4,stamina:-13,defending:-22,marking:-28,tackling:-31,heading:-18,
    positioning:5,decisions:2,composure:4,leadership:0,teamwork:1,reflexes:10,goalkeeping:9,
    penalties:-26,freeKicks:-32,corners:-34,weakFoot:-17},
  DF:{pace:-1,acceleration:-3,shooting:-14,finishing:-19,passing:-2,longPassing:0,control:-3,dribbling:-10,
    technique:-4,creativity:-9,strength:8,stamina:3,defending:10,marking:9,tackling:9,heading:8,
    positioning:7,decisions:3,composure:4,leadership:3,teamwork:5,reflexes:-35,goalkeeping:-52,
    penalties:-10,freeKicks:-13,corners:-16,weakFoot:-13},
  OS:{pace:-2,acceleration:-1,shooting:-4,finishing:-10,passing:10,longPassing:8,control:8,dribbling:5,
    technique:8,creativity:9,strength:-2,stamina:7,defending:-3,marking:-6,tackling:-2,heading:-10,
    positioning:3,decisions:6,composure:5,leadership:2,teamwork:8,reflexes:-41,goalkeeping:-55,
    penalties:-4,freeKicks:2,corners:5,weakFoot:-8},
  FV:{pace:8,acceleration:9,shooting:9,finishing:10,passing:-3,longPassing:-8,control:6,dribbling:7,
    technique:5,creativity:1,strength:2,stamina:-2,defending:-23,marking:-27,tackling:-26,heading:4,
    positioning:6,decisions:2,composure:5,leadership:-2,teamwork:-1,reflexes:-39,goalkeeping:-55,
    penalties:5,freeKicks:-3,corners:-10,weakFoot:-7}
};

export function attributesFor(player:Player):Attributes{
  const base=defaults[player.position]??{};
  const e=player.performance??{};
  const experience=clamp(Math.log1p(Math.max(e.careerApps??0,e.priorLineupApps??0))*.9-1,-1,5);
  const years=player.age||25;
  const quick=clamp((25-years)*.7,-9,5);
  const finishing=player.position==="KL"?0:Math.min(7,(e.currentGoals??0)/Math.max(4,e.currentApps??0)*14);
  const assists=Math.min(6,(e.currentAssists??0)/Math.max(4,e.currentApps??0)*17);
  const derived={agility:((base.pace??0)+(base.dribbling??0))/2+quick*.6,shotPower:((base.strength??0)+(base.shooting??0))/2,longShots:((base.shooting??0)+(base.technique??0))/2,vision:((base.passing??0)+(base.creativity??0))/2+assists*.5};
 const bonus:Partial<Record<Attribute,number>>={
    pace:quick,acceleration:quick*1.15,stamina:quick*.55,shooting:finishing*.7,finishing,
    passing:assists*.6,longPassing:assists*.4,creativity:assists,decisions:experience,composure:experience*.8,
    leadership:experience+Math.min(7,(e.coveredCaptaincies??0)*1.2+(e.priorCaptaincies??0)*.55),teamwork:experience*.5,positioning:experience*.7
  };
  const trained=player.trained??{};
  return Object.fromEntries(keys.map(key=>[key,rating(player.ability+(base[key]??0)+((derived as Partial<Record<Attribute,number>>)[key]??0)+(bonus[key]??0)+(trained[key]??0))])) as Attributes;
}

export function roleFit(player:Player,position:string){
  if(player.position===position)return 1;
  if(position==="KL"||player.position==="KL")return .42;
  if(player.position==="?"||position==="?")return .87;
  return player.position==="OS"||position==="OS"?.88:.74;
}

export function marketValue(player:Pick<Player,"ability"|"potential"|"age"|"performance">){
  const years=player.age||25;
  const upside=1+(player.potential-player.ability)/65;
  const ageFactor=years<=25?1:Math.max(.28,1-(years-25)*.053);
  const simulated=95000*2**((player.ability-48)/5.8)*upside*ageFactor;
  const reference=player.performance?.marketEstimate;
  const price=reference?Math.exp(Math.log(reference)*.62+Math.log(simulated)*.38):simulated;
  return Math.round(clamp(price,10000,220000000)/1000)*1000;
}

export function weeklyWage(player:Pick<Player,"ability"|"value"|"performance">){
  return player.performance
    ?Math.round(clamp(140+player.value*.00056+Math.max(0,player.ability-45)**2*1.5,160,360000)/10)*10
    :Math.max(100,Math.round(player.ability*45));
}

export function ratingBand(value:number){
  if(value>=95)return "Olağanüstü dünya yıldızı";
  if(value>=90)return "Dünya çapında elit";
  if(value>=85)return "Üst düzey yıldız";
  if(value>=80)return "Çok kaliteli futbolcu";
  if(value>=75)return "Kaliteli profesyonel";
  if(value>=70)return "İyi profesyonel";
  if(value>=60)return "Orta seviyeli profesyonel";
  if(value>=50)return "Alt lig seviyesi";
  if(value>=40)return "Gelişmekte olan / düşük seviye";
  return "Başlangıç / düşük amatör";
}

export const stars=(value:number)=>Math.max(1,Math.min(5,Math.round(value/20)));
