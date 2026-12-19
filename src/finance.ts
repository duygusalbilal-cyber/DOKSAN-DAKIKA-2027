import {matchDate} from "./calendar";
import {weeklyWage} from "./playerRatings";
import type {Career} from "./engine";
import type {Management} from "./management";

/** Finans hareketi. Eski kayıtlarda yalnızca label/amount bulunur; yeni kayıtlar sezon/hafta ile damgalanır. */
export interface LedgerLine {label:string;amount:number;cat?:FinanceCategory;season?:number;week?:number;legacy?:boolean}

export const incomeCategories={bilet:"Bilet satışları",kombine:"Kombine satışları",sponsor:"Sponsorluk",yayin:"Yayın geliri",
 forma:"Forma satışları",odul:"Turnuva ödülleri",satis:"Oyuncu satışları",digerGelir:"Diğer gelirler"} as const;
export const expenseCategories={maas:"Oyuncu maaşları",ekip:"Teknik ekip maaşları",transfer:"Transfer bedelleri",prim:"Primler",
 tesis:"Tesis giderleri",stadyum:"Stadyum giderleri",borc:"Borç ve taksit ödemeleri",digerGider:"Diğer giderler"} as const;
export type IncomeCategory=keyof typeof incomeCategories;
export type ExpenseCategory=keyof typeof expenseCategories;
export type FinanceCategory=IncomeCategory|ExpenseCategory;
export const categoryLabels:Record<FinanceCategory,string>={...incomeCategories,...expenseCategories};

/** Etiketten kategori: eski kayıtlar ve kategori verilmemiş hareketler için. */
export function categorize(line:LedgerLine):FinanceCategory{
 if(line.cat)return line.cat;
 const l=line.label.toLocaleLowerCase("tr-TR"), income=line.amount>=0;
 if(income){
  if(l.includes("bilet"))return "bilet";
  if(l.includes("kombine"))return "kombine";
  if(l.includes("sponsor"))return "sponsor";
  if(l.includes("yayın"))return "yayin";
  if(l.includes("forma"))return "forma";
  if(l.includes("ödül")||l.includes("galibiyet primi"))return "odul";
  if(l.includes("satış")||l.includes("alacağı")||l.includes("pay"))return "satis";
  return "digerGelir";
 }
 if(l.includes("teknik ekip")||l.includes("işe alım")||l.includes("antrenörü")||l.includes("teknik direktör maaşı"))return "ekip";
 if(l.includes("maaş"))return "maas";
 if(l.includes("prim"))return "prim";
 if(l.includes("taksit")||l.includes("borç"))return "borc";
 if(l.includes("stadyum"))return "stadyum";
 if(l.includes("tesis")||l.includes("altyapı"))return "tesis";
 if(l.includes("peşin")||l.includes("opsiyon")||l.includes("kiralama")||l.includes("transfer")||l.includes("menajer")||l.includes("pay"))return "transfer";
 return "digerGider";
}

export const monthNames=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];

/** Aylık defter: anahtar "sezon:yıl-ay". Değerler kategori toplamlarıdır. */
export type FinanceBook=Record<string,Partial<Record<FinanceCategory,number>>>;

export function monthKey(season:number,week:number,totalWeeks:number){
 const d=matchDate(season,week,totalWeeks);
 return `${season}:${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}`;
}
export function monthLabel(key:string){
 const [,ym]=key.split(":");const [y,mo]=ym.split("-").map(Number);
 return `${monthNames[mo-1]} ${y}`;
}

/**
 * Damgasız (henüz deftere işlenmemiş) hareketleri sezon/hafta ile damgalar ve aylık deftere ekler.
 * İlk çalıştırmada (Aşama 5 öncesi kayıt) mevcut hareketler "önceki kayıt" olarak işaretlenir ve deftere eklenmez.
 */
export function bookLedger(ledger:LedgerLine[],book:FinanceBook|undefined,season:number,week:number,totalWeeks:number,firstRun:boolean){
 const next:FinanceBook={...(book??{})};
 const key=monthKey(season,week,totalWeeks);
 const lines=ledger.map(line=>{
  if(line.season!==undefined||line.legacy)return line;
  if(firstRun)return {...line,legacy:true};
  const cat=categorize(line);
  const month={...(next[key]??{})};
  month[cat]=(month[cat]??0)+line.amount;
  next[key]=month;
  return {...line,cat,season,week};
 });
 return {ledger:lines,book:next};
}

export interface FinanceSummary {income:Partial<Record<IncomeCategory,number>>;expense:Partial<Record<ExpenseCategory,number>>;totalIncome:number;totalExpense:number;net:number}
export function summarize(rows:Partial<Record<FinanceCategory,number>>[]):FinanceSummary{
 const income:Partial<Record<IncomeCategory,number>>={}, expense:Partial<Record<ExpenseCategory,number>>={};
 for(const row of rows)for(const [cat,value] of Object.entries(row) as [FinanceCategory,number][]){
  if(cat in incomeCategories)income[cat as IncomeCategory]=(income[cat as IncomeCategory]??0)+value;
  else expense[cat as ExpenseCategory]=(expense[cat as ExpenseCategory]??0)+value;
 }
 const totalIncome=Object.values(income).reduce((s,v)=>s+v,0), totalExpense=Object.values(expense).reduce((s,v)=>s+v,0);
 return {income,expense,totalIncome,totalExpense,net:totalIncome+totalExpense};
}
export function monthlyReports(book:FinanceBook|undefined){
 return Object.entries(book??{}).sort(([a],[b])=>a<b?1:-1).map(([key,row])=>({key,label:monthLabel(key),season:+key.split(":")[0],...summarize([row])}));
}
export function seasonReport(book:FinanceBook|undefined,season:number){
 return summarize(Object.entries(book??{}).filter(([k])=>+k.split(":")[0]===season).map(([,row])=>row));
}
export function reportSeasons(book:FinanceBook|undefined){return [...new Set(Object.keys(book??{}).map(k=>+k.split(":")[0]))].sort((a,b)=>b-a);}

/** Haftalık oyuncu maaş toplamı (sözleşmeden, yoksa piyasa maaşı). */
export function wageBill(c:Career,m:Management){
 return c.players.filter(p=>p.clubId===c.clubId&&!p.retired).reduce((s,p)=>s+(m.contracts?.[p.id]?.wage??weeklyWage(p)),0);
}

/** Forma satışı: taraftar, itibar, kadro yıldızları ve yeni yıldız transferi heyecanı. Kulübün payı. */
export function shirtSales(fans:number,reputation:number,capacity:number,hype:number,starPower:number){
 const buyers=capacity*(.0025+fans/100*.006)*(1+hype/100)*(.7+starPower/100);
 return Math.round(buyers*(60+reputation*.4)*.3);
}

/** Stadyum (bakım, güvenlik, enerji) ve tesis giderleri: haftalık. */
export function upkeep(capacity:number,stadiumLevel:number,facilities:number,trainingLevel:number){
 return {stadium:Math.round(capacity*.09+stadiumLevel*1600), facility:Math.round(1800+(facilities+trainingLevel)*1300)};
}

/** Yönetimin bir sezon için onayladığı bütçeler. Güven yüksekse daha cömerttir. */
export function seasonBudgets(balance:number,wages:number,board:number){
 const share=.3+Math.max(0,Math.min(100,board))/100*.3;
 return {transferBudget:Math.max(0,Math.round(balance*share/1000)*1000),wageBudget:Math.round(wages*1.08/100)*100};
}

export const boardRequestKinds={transfer:"Transfer bütçesi artırımı",maas:"Maaş bütçesi artırımı",tesis:"Antrenman tesisi geliştirme",stadyum:"Stadyum kapasitesi artırma"} as const;
export type BoardRequestKind=keyof typeof boardRequestKinds;
export interface BoardProject {kind:"tesis"|"stadyum";done:number;cost:number}

/**
 * Yönetim talebi değerlendirmesi. Kabul: güven, kasa ve son haftaların finans dengesi yeterliyse.
 * Her talep türü sezonda bir kez yapılabilir.
 */
export function evaluateBoardRequest(kind:BoardRequestKind,ctx:{board:number;balance:number;transferBudget:number;wageBudget:number;wages:number;
 recentNet:number;stadiumLevel:number;trainingLevel:number;capacity:number}){
 const {board,balance}=ctx;
 const free=balance-ctx.transferBudget;
 switch(kind){
  case "transfer":{
   const amount=Math.round(Math.max(0,Math.min(free*.4,balance*.2))/1000)*1000;
   if(board<55)return {ok:false,reason:"Yönetim güveni bu talep için yetersiz (en az 55 gerekli)."};
   if(amount<50000)return {ok:false,reason:"Kulübün kasası ek transfer bütçesine izin vermiyor."};
   return {ok:true,amount,reason:`Yönetim transfer bütçesini ${amount.toLocaleString("tr-TR")} € artırdı.`};
  }
  case "maas":{
   const amount=Math.round(ctx.wageBudget*.1/100)*100;
   if(board<50)return {ok:false,reason:"Yönetim güveni bu talep için yetersiz (en az 50 gerekli)."};
   if(ctx.recentNet<0&&balance<ctx.wages*20)return {ok:false,reason:"Son haftalarda kulüp zarar ediyor; maaş bütçesi artırılmadı."};
   return {ok:true,amount,reason:`Yönetim haftalık maaş bütçesini ${amount.toLocaleString("tr-TR")} € artırdı.`};
  }
  case "tesis":{
   const cost=(ctx.trainingLevel+1)*280000;
   if(ctx.trainingLevel>=4)return {ok:false,reason:"Antrenman tesisi en üst seviyede."};
   if(board<45)return {ok:false,reason:"Yönetim güveni bu yatırım için yetersiz (en az 45 gerekli)."};
   if(free<cost)return {ok:false,reason:"Transfer bütçesi dışında yatırım için yeterli kaynak yok."};
   return {ok:true,cost,weeks:8,reason:`Tesis projesi onaylandı: ${cost.toLocaleString("tr-TR")} €, 8 haftada tamamlanacak.`};
  }
  case "stadyum":{
   const cost=(ctx.stadiumLevel+1)*650000;
   if(ctx.stadiumLevel>=4)return {ok:false,reason:"Stadyum genişletmesi en üst seviyede."};
   if(board<60)return {ok:false,reason:"Yönetim güveni bu yatırım için yetersiz (en az 60 gerekli)."};
   if(free<cost)return {ok:false,reason:"Transfer bütçesi dışında yatırım için yeterli kaynak yok."};
   return {ok:true,cost,weeks:16,reason:`Stadyum genişletmesi onaylandı: ${cost.toLocaleString("tr-TR")} €, 16 haftada tamamlanacak (+2.200 kapasite).`};
  }
 }
}
