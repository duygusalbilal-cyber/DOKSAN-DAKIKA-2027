/**
 * Gelen kutusu: kategoriler, öncelik, okundu/okunmadı, arşiv, filtre ve tekrar bildirim önleme.
 * Oyunun eski haber listesi (metin) korunur; her metin bir kez gelen kutusu mesajına dönüştürülür.
 */
export const inboxCategories=["Transfer","Sakatlık","Ceza","Antrenman","Scout raporu","Yönetim","Finans","Maç hazırlığı","Oyuncu görüşmesi","Basın","Sözleşme","Fikstür"] as const;
export type InboxCategory=typeof inboxCategories[number];
/** 0 bilgi, 1 önemli, 2 karar gerekli (kritik). */
export type Priority=0|1|2;
export interface InboxItem {id:string;season:number;week:number;cat:InboxCategory;priority:Priority;text:string;read?:boolean;archived?:boolean;offer?:string}

const rules:[RegExp,InboxCategory,Priority][]=[
 [/iş teklif|görevinize son|görevine son|teknik direktörlük için|milli takım teknik|sözleşme uzatma teklifi/i,"Yönetim",2],
 [/yönetim uyarısı/i,"Yönetim",2],
 [/oyuncu talebi/i,"Oyuncu görüşmesi",2],
 [/sözleşme uyarısı|sözleşmesi bitti|sözleşme|serbest kal/i,"Sözleşme",1],
 [/sakat|sağlık ekibi|nüksett|iyileşti/i,"Sakatlık",1],
 [/kırmızı|ceza|cezalı|sarı kart/i,"Ceza",1],
 [/transfer|kiralan|satıldı|ilgileniyor|teklif|bonservis/i,"Transfer",0],
 [/antrenman|program tamam|uyum|alışkanlık|altyapı|u19|genç oyuncu/i,"Antrenman",0],
 [/scout|gözlem|rapor hazır/i,"Scout raporu",0],
 [/yönetim|başkan|sezon değerlendirmesi|beklenti|hedef/i,"Yönetim",1],
 [/finans|gelir|gider|bütçe|kasa|sponsor|kombine|forma satış/i,"Finans",0],
 [/basın|gazete|medya/i,"Basın",0],
 [/söz |sözünü|moral|görüşme|kaptan|mutsuz|lider/i,"Oyuncu görüşmesi",0],
 [/maç öncesi|rakip analizi|hazırlık|maç analizi|yardımcı antrenör/i,"Maç hazırlığı",0],
 [/hafta \d+:|fikstür|kura|kupa|bay hafta/i,"Fikstür",0],
];

/** Mesaj başlığına (" · " öncesi) göre kesin kategori. */
const prefixes:[string,InboxCategory,Priority][]=[
 ["iş teklifi","Yönetim",2],["milli takım teklifi","Yönetim",2],["sözleşme uzatma teklifi","Sözleşme",2],["yönetim uyarısı","Yönetim",2],
 ["oyuncu talebi","Oyuncu görüşmesi",2],["sözleşme uyarısı","Sözleşme",1],["sözleşme","Sözleşme",1],["yönetim kurulu","Yönetim",1],["yönetim","Yönetim",1],
 ["sezon değerlendirmesi","Yönetim",1],["yönetim beklentisi","Yönetim",1],["basın","Basın",0],["taraftar","Basın",0],["finans","Finans",0],
 ["sağlık ekibi","Sakatlık",1],["yardımcı antrenör","Maç hazırlığı",0],["maç analizi","Maç hazırlığı",0],["maçın öne çıkan futbolcusu","Fikstür",0],
 ["rakip kulüp","Fikstür",0],["scout","Scout raporu",0],["gözlem","Scout raporu",0],["antrenman","Antrenman",0],["altyapı","Antrenman",0],
 ["kupa","Fikstür",0],["teklif reddedildi","Yönetim",0],["teklif süresi doldu","Yönetim",0],["milli takım","Yönetim",1],["teknik direktör","Yönetim",1],["yerel basın","Basın",0]];

export function classify(text:string):{cat:InboxCategory;priority:Priority}{
 const head=text.split(" · ")[0].toLocaleLowerCase("tr-TR").trim();
 for(const [prefix,cat,priority] of prefixes)if(head===prefix||head.startsWith(prefix+" ")&&text.includes(" · "))return {cat,priority};
 const lower=text.toLocaleLowerCase("tr-TR");
 for(const [re,cat,priority] of rules)if(re.test(lower))return {cat,priority};
 return {cat:"Fikstür",priority:0};
}

/** Tekrar anahtarı: sayılar ve hafta numaraları değişse de aynı olay aynı anahtarı verir mi diye değil, metnin kendisi. */
const keyOf=(text:string)=>text.trim().toLocaleLowerCase("tr-TR");
const hash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return (h>>>0).toString(36);};

/**
 * Yeni haber metinlerini gelen kutusuna ekler. Aynı metin son 6 hafta içinde zaten varsa yeniden eklenmez.
 * news: en yeni başta. inbox: en yeni başta.
 */
export function syncInbox(inbox:InboxItem[]|undefined,news:string[],season:number,week:number,financeWeek:number,firstRun:boolean):InboxItem[]{
 const list=inbox??[];
 if(firstRun){
  // Aşama 5 öncesi kayıtlar: mevcut haberler okunmuş olarak aktarılır.
  const seen=new Set<string>();
  return news.filter(t=>{const k=keyOf(t);if(seen.has(k))return false;seen.add(k);return true;})
   .map((text,i)=>({id:`eski-${i}`,season,week,...classify(text),text,read:true})).slice(0,300);
 }
 const recent=new Map<string,InboxItem>();
 for(const item of list)if(!recent.has(keyOf(item.text)))recent.set(keyOf(item.text),item);
 const fresh:InboxItem[]=[];
 const batch=new Set<string>();
 for(const text of news){
  const k=keyOf(text);
  if(batch.has(k))continue;
  const old=recent.get(k);
  if(old&&(old.season===season&&week-old.week<=6||old.id.startsWith("eski-")))continue;
  batch.add(k);
  fresh.push({id:`${financeWeek}-${hash(k)}`,season,week,...classify(text),text});
 }
 return [...fresh,...list].slice(0,400);
}

/** Henüz senkronlanmamış (hafta içinde eklenen) haberler: ekranda gösterim için. Kayda yazılmaz. */
export function pendingItems(inbox:InboxItem[]|undefined,news:string[],season:number,week:number):InboxItem[]{
 const known=new Set((inbox??[]).map(i=>keyOf(i.text)));
 const out:InboxItem[]=[];
 for(const text of news){
  const k=keyOf(text);
  if(known.has(k))break; // news en yeni başta: bilinen ilk metinden sonrası zaten işlenmiş
  known.add(k);
  out.push({id:`bekleyen-${hash(k)}`,season,week,...classify(text),text});
 }
 return out;
}

export function sortInbox(items:InboxItem[]){
 return items.slice().sort((a,b)=>Number(!!a.archived)-Number(!!b.archived)||
  (b.priority===2&&!b.read?1:0)-(a.priority===2&&!a.read?1:0)||b.season-a.season||b.week-a.week);
}

export function markRead(inbox:InboxItem[],pending:InboxItem[],ids:string[],patch:Partial<InboxItem>):InboxItem[]{
 const set=new Set(ids);
 const promoted=pending.filter(p=>set.has(p.id)).map(p=>({...p,id:`kayit-${p.season}-${p.week}-${hash(keyOf(p.text))}`,...patch}));
 return [...promoted,...inbox.map(i=>set.has(i.id)?{...i,...patch}:i)];
}
