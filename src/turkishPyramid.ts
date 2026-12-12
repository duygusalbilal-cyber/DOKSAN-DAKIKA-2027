/**
 * Türkiye futbol piramidi 2026/27.
 *
 * Kulüp adları ve grupları: TFF 1. Lig, TFF 2. Lig, TFF 3. Lig ve Profesyonelliğe Geçiş Ligi (eski BAL)
 * 2026/27 kadroları kamuya açık lig listelerinden alınmıştır. Bu liglerin oyuncu kadroları kaynakta
 * bulunmadığı için oyuncular oyun tarafından üretilir (kurgusal isimler).
 * Amatör il ligleri (Süper Amatör Lig) 81 il için temsili, kurgusal kulüplerle oluşturulur.
 */
import type {Database,League,RealClub,RealPlayer} from "./database";
import {uniqueName} from "./names";
import {realSquads} from "./turkishRealSquads";
import {realAmateur} from "./turkishAmateurClubs";

export const PYRAMID_VERSION=1;
const SOURCE="DD27 · 2026/27 TFF lig listeleri (kulüp adları) · oyuncular oyun tarafından üretildi";
const AMATEUR_SOURCE="DD27 · temsili amatör kulüp (kurgusal)";
const AMATEUR_REAL="2026/27 il amatör lig kura listesi";

type Row=[name:string,city:string];

const firstLeague:Row[]=[
 ["Antalyaspor","Antalya"],["Bandırmaspor","Balıkesir"],["Batman Petrolspor","Batman"],["Bodrumspor","Muğla"],["Boluspor","Bolu"],
 ["Bursaspor","Bursa"],["Esenler Erokspor","İstanbul"],["Fatih Karagümrük","İstanbul"],["Iğdır FK","Iğdır"],["İstanbulspor","İstanbul"],
 ["Kayserispor","Kayseri"],["Keçiörengücü","Ankara"],["Manisa FK","Manisa"],["Mardin 1969","Mardin"],["Muğlaspor","Muğla"],
 ["Pendikspor","İstanbul"],["Sarıyer","İstanbul"],["Sivasspor","Sivas"],["Ümraniyespor","İstanbul"],["Vanspor","Van"]
];
const secondWhite:Row[]=[
 ["Aliağa FK","İzmir"],["Elazığspor","Elazığ"],["Güzide Gebzespor","Kocaeli"],["Çorluspor 1947","Tekirdağ"],["Muşspor","Muş"],
 ["68 Aksaray Belediyespor","Aksaray"],["Somaspor","Manisa"],["Şanlıurfaspor","Şanlıurfa"],["İnegöl Kafkasspor","Bursa"],["Ankaraspor","Ankara"],
 ["Erbaaspor","Tokat"],["Sebatspor","Trabzon"],["Isparta 32","Isparta"],["Arnavutköy Belediyespor","İstanbul"],["Menemen FK","İzmir"],
 ["Kastamonuspor","Kastamonu"],["Hatayspor","Hatay"],["Adana Demirspor","Adana"]
];
const secondRed:Row[]=[
 ["52 Orduspor","Ordu"],["Sakaryaspor","Sakarya"],["Ankara Demirspor","Ankara"],["12 Bingölspor","Bingöl"],["Serikspor","Antalya"],
 ["Beyoğlu Yeni Çarşı","İstanbul"],["Kütahyaspor","Kütahya"],["Kırklarelispor","Kırklareli"],["Erzincanspor","Erzincan"],
 ["Kahramanmaraş İstiklalspor","Kahramanmaraş"],["Karacabey Belediyespor","Bursa"],["İnegölspor","Bursa"],["Adana 01","Adana"],
 ["1461 Trabzon","Trabzon"],["Ankaragücü","Ankara"],["İskenderunspor","Hatay"],["Fethiyespor","Muğla"]
];
const third:Row[][]=[
 [["Amasyaspor","Amasya"],["Beykoz Anadoluspor","İstanbul"],["Beykoz İshaklıspor","İstanbul"],["Bulvarspor","Kocaeli"],["Düzcespor","Düzce"],
  ["Fatsa Belediyespor","Ordu"],["Galataspor","İstanbul"],["Gölcükspor","Kocaeli"],["İnkılap Futbol","İstanbul"],["Karabük İdmanyurdu","Karabük"],
  ["Karadeniz Ereğli Belediyespor","Zonguldak"],["Küçükçekmece Sinopspor","İstanbul"],["Orduspor 1967","Ordu"],["Pazarspor","Rize"],
  ["Silivrispor","İstanbul"],["Tokat Belediyespor","Tokat"],["Yalova FK 77","Yalova"],["Zonguldakspor","Zonguldak"]],
 [["1922 Akşehirspor","Konya"],["Alanya 1221 Futbol","Antalya"],["Altay","İzmir"],["Ayvalıkgücü Belediyespor","Balıkesir"],["Balıkesirspor","Balıkesir"],
  ["Bigaspor","Çanakkale"],["Bucaspor 1928","İzmir"],["Bursa Nilüfer Futbol","Bursa"],["Bursa Yıldırımspor","Bursa"],["Denizli İdmanyurdu 1959","Denizli"],
  ["Eskişehir Anadoluspor","Eskişehir"],["Eskişehirspor","Eskişehir"],["Etimesgutspor","Ankara"],["Karşıyaka","İzmir"],["Kepezspor","Antalya"],
  ["Söke 1970","Aydın"],["Tire 2021 Futbol","İzmir"],["Uşakspor","Uşak"]],
 [["Adanaspor","Adana"],["Ağrı 1970","Ağrı"],["Bitlis 1916 Futbol","Bitlis"],["Diyarbekirspor","Diyarbakır"],["Erciyes 38 Futbol","Kayseri"],
  ["Karaköprü Belediyespor","Şanlıurfa"],["Karaman FK","Karaman"],["Kırıkkale FK","Kırıkkale"],["Kırşehir Futbol","Kırşehir"],
  ["Malatya Yeşilyurtspor","Malatya"],["Mazıdağı Fosfatspor","Mardin"],["Niğde Belediyespor","Niğde"],["Osmaniyespor","Osmaniye"],
  ["Silifke Belediyespor","Mersin"],["Yaz Sigorta Adaletgücüspor",""],["Yeni Malatyaspor","Malatya"],["Yeni Mersin İdmanyurdu","Mersin"],
  ["Yozgat Belediyesi Bozokspor","Yozgat"]]
];
/** Profesyonelliğe Geçiş Ligi 2026/27 grupları: "il|kulüp" satırları. */
const pgl:string[]=[
 "ADANA|ALADAĞ GÜCÜ SPOR;ADANA|CEYHAN 1967 FUTBOL KULÜBÜ;ADANA|SARIÇAM KÜRKÇÜLER SPOR;GAZİANTEP|GAZİANTEP ŞEHİT KAMİL BLD. SPOR;GAZİANTEP|NİZİPSPOR;GAZİANTEP|ŞEHİTKAMİL KARŞIYAKA FUTBOL SPOR;HATAY|İSKENDERUN 1967 SPOR;KİLİS|KİLİS 1984 A.Ş.;KİLİS|KİLİS BİRLİKGÜCÜ GENÇLİK SPOR;MERSİN|AKDENİZ BELEDİYESPOR;MERSİN|ERDEMLİ BELEDİYESPOR;MERSİN|MERSİN KARACAİLYAS SPOR",
 "AMASYA|MERZİFONSPOR;BAYBURT|BAYBURTSPOR;GİRESUN|1926 BULANCAKSPOR;GİRESUN|GİRESUNSPOR;GİRESUN|KEŞAP SPOR;ORDU|AYBASTISPOR;ORDU|ULUBEY BELEDİYESPOR;SAMSUN|LADİK BELEDİYESPOR;SAMSUN|TEKKEKÖY SPOR;SAMSUN|ÇARŞAMBASPOR;TOKAT|TURHAL 60 FUTBOL SPOR",
 "ADIYAMAN|KAHTA 02 SPOR;ELAZIĞ|KOVANCILAR SPOR;KAHRAMANMARAŞ|AFŞİN SPOR;KAHRAMANMARAŞ|KAHRAMANMARAŞ SPOR A.Ş.;KAHRAMANMARAŞ|ONİKİŞUBAT SPOR;KAYSERİ|KAYSERİ ŞEKERSPOR;KAYSERİ|KOCASİNAN ŞİMŞEK SPOR;MALATYA|BATTALGAZİ BELEDİYE SPOR;MALATYA|HEKİMHAN FUTBOL SPOR;NEVŞEHİR|DERİNKUYUGÜCÜ;NEVŞEHİR|NEVŞEHİR KAPADOKYA GÜCÜ;SİVAS|SİVAS GÜCÜ BELEDİYE SPOR;TUNCELİ|DERSİM SPOR;YOZGAT|SORGUN BELEDİYESPOR",
 "İSTANBUL|ACIBADEM;İSTANBUL|ATTEC CEVİZLİ ANADOLU SPOR;İSTANBUL|BEYOĞLU ÇUKUR SPOR;İSTANBUL|FERİKÖY;İSTANBUL|FUZUL VEFA SPOR;İSTANBUL|İFA;İSTANBUL|İSTANBUL BEYLİKDÜZÜSPOR;İSTANBUL|İSTANBUL TUZLA 1530 BİRLİKGÜCÜ SPOR;İSTANBUL|MALTEPESPOR;İSTANBUL|GÜLSUYU SPOR;İSTANBUL|SULTANBEYLİ BELEDİYE SPOR;İSTANBUL|SULTANGAZİ SPOR",
 "EDİRNE|EDİRNESPOR;EDİRNE|KEŞAN SPOR;EDİRNE|UZUNKÖPRÜSPOR;KIRKLARELİ|VİZE SPOR;TEKİRDAĞ|ERGENE VELİMEŞE SPOR;TEKİRDAĞ|MARMARA EREĞLİSİ BELEDİYE SPOR;TEKİRDAĞ|TEKİRDAĞSPOR;İSTANBUL|GÖKTÜRK SARAY SPOR;İSTANBUL|KÜÇÜKÇEKMECE SPOR;İSTANBUL|KÜÇÜKÇEKMECE İDMAN YURDU SPOR;İSTANBUL|LEVENT FUTBOL SPOR",
 "BİLECİK|OSMANELİ SPOR;DÜZCE|GÖLYAKA SPOR;KOCAELİ|ALİKAHYA BELEDİYE SPOR;KOCAELİ|DARICA 1934 GENÇLERBİRLİĞİ SPOR;KOCAELİ|KARAMÜRSEL SPOR;KOCAELİ|ÇAYIROVA SPOR;SAKARYA|AS AKYAZISPOR;SAKARYA|HENDEK SPOR;SAKARYA|SAPANCA SPOR;ZONGULDAK|AVS ÇAYCUMA SPOR;ZONGULDAK|DEVREK BELEDİYESPOR;ZONGULDAK|KOZLU BELEDİYESPOR",
 "ANKARA|ANKARA TKİ;ANKARA|BAŞARI 2025 SPOR;ANKARA|KAHRAMANKAZAN BELEDİYESPOR;ANKARA|KEÇİÖREN BELEDİYESİ BAĞLUM SPOR;ANKARA|POLATLI 1926 SPOR;BARTIN|ARIT KAYADİBİ SPOR;BOLU|ALADAĞSPOR;ESKİŞEHİR|ESKİŞEHİR DEMİRSPOR;KARABÜK|SAFRANBOLU SPOR;KASTAMONU|CİDE BELEDİYE SPOR;KIRIKKALE|HACILAR BELEDİYESPOR;SİNOP|SİNOPSPOR;ÇANKIRI|ÇANKIRI FUTBOL SPOR;ÇORUM|GENÇLİK MİMAR SİNAN SPOR",
 "BATMAN|BATMAN SASON SPOR;BİNGÖL|MURAT 2020 GENÇ SPOR;DİYARBAKIR|DİYARBAKIR BÜYÜKŞEHİR BELEDİYE SPOR;DİYARBAKIR|SUR BELEDİYESPOR;HAKKARİ|HAKKARİ ZAP SPOR;MARDİN|NUSAYBİN BELEDİYESPOR;MUŞ|HASKÖY GENÇLERBİRLİĞİ SPOR;SİİRT|SİİRT FUTBOL SPOR;VAN|İLVAN SPOR;ŞANLIURFA|BOZOVA SPOR;ŞANLIURFA|VİRANŞEHİR BELEDİYE SPOR;ŞANLIURFA|ŞANLIURFA BÜYÜKŞEHİR BELEDİYESPOR;ŞIRNAK|CİZRE BELEDİYESPOR",
 "ARDAHAN|SERHAT ARDAHANSPOR;ARTVİN|ARTVİN HOPASPOR;ARTVİN|BORÇKA SPOR;AĞRI|DOĞUBAYAZIT FUTBOL SPOR;ERZURUM|ERZURUM BÜYÜKŞEHİR BELEDİYESPOR;KARS|KARS 36 SPOR;RİZE|FINDIKLI 1974 SPOR;RİZE|ÇAYELİ SPOR;TRABZON|ARSİN GURUR SPOR;TRABZON|BEŞİKDÜZÜ 1834 SPOR;TRABZON|SÜRMENESPOR",
 "AYDIN|AYDIN BÜYÜKŞEHİR BELEDİYE SPOR;AYDIN|ÇİNE MADRANSPOR;AYDIN|İNCİRLİOVA BELEDİYE SPOR;MANİSA|AKHİSAR 45 SPOR;MANİSA|MANİSA 1965 NURLUPINAR GENÇLERGÜCÜ SPOR;MANİSA|MANİSA KARAKÖY SPOR;MANİSA|MANİSASPOR;İZMİR|BORNOVA 1877 SPOR;İZMİR|KARABURUN YARIMADA SPOR;İZMİR|GÜZELBAHÇE FUTBOL SPOR;İZMİR|YEŞİLOVA FK;İZMİR|ÖDEMİŞ SPOR;İZMİR|İZMİR ÇORUHLU FK;İZMİR|TORBALI SPOR",
 "BALIKESİR|BALIKESİR YILDIZ SPOR;BALIKESİR|BURHANİYE BELEDİYESPOR;BALIKESİR|ETİ MADEN ETİ SPOR;BURSA|GEMLİK SPOR;BURSA|KESTEL ÇİLEK SPOR;BURSA|YENİŞEHİR BELEDİYESPOR;BURSA|ZAFERSPOR;BURSA|İZNİKSPOR;KÜTAHYA|TKİ TAVŞANLI LİNYİTSPOR;YALOVA|TEŞVİKİYE BELEDİYE SPOR;YALOVA|ÇİFTLİKKÖY BELEDİYESPOR;ÇANAKKALE|EZİNESPOR;ÇANAKKALE|ÇANAKKALE SPOR",
 "AFYONKARAHİSAR|1923 AFYONKARAHİSAR SPOR;AFYONKARAHİSAR|ÇAKIRKÖY SPOR;ANTALYA|GAZİPAŞA BELEDİYESPOR;ANTALYA|KORKUTELİ BELEDİYE SPOR;ANTALYA|MANAVGAT BELEDİYESPOR;BURDUR|BUCAK BELEDİYE OĞUZHANSPOR;DENİZLİ|ÇİVRİL BELEDİYE SPOR;DENİZLİ|ÇAL BELEDİYESPOR;ISPARTA|KEÇİBORLU BELEDİYESPOR;KONYA|1955 SEYDİŞEHİR ALÜMİNYUM SPOR;KONYA|KULU BELEDİYE SPOR;MUĞLA|MARMARİS BELEDİYESİ FUTBOL SPOR;MUĞLA|TURGUTREİS SPOR"
];
export const provinces=["Adana","Adıyaman","Afyonkarahisar","Ağrı","Amasya","Ankara","Antalya","Artvin","Aydın","Balıkesir","Bilecik","Bingöl",
 "Bitlis","Bolu","Burdur","Bursa","Çanakkale","Çankırı","Çorum","Denizli","Diyarbakır","Edirne","Elazığ","Erzincan","Erzurum","Eskişehir",
 "Gaziantep","Giresun","Gümüşhane","Hakkari","Hatay","Isparta","Mersin","İstanbul","İzmir","Kars","Kastamonu","Kayseri","Kırklareli",
 "Kırşehir","Kocaeli","Konya","Kütahya","Malatya","Manisa","Kahramanmaraş","Mardin","Muğla","Muş","Nevşehir","Niğde","Ordu","Rize",
 "Sakarya","Samsun","Siirt","Sinop","Sivas","Tekirdağ","Tokat","Trabzon","Tunceli","Şanlıurfa","Uşak","Van","Yozgat","Zonguldak",
 "Aksaray","Bayburt","Karaman","Kırıkkale","Batman","Şırnak","Bartın","Ardahan","Iğdır","Yalova","Karabük","Kilis","Osmaniye","Düzce"];
const amateurSuffixes=["Gençlikspor","İdmanyurdu","Gücü","Birlikspor","Yıldızspor","Demirspor","Anadoluspor","Hilalspor","Sanayispor",
 "Gençlerbirliği","Ateşspor","Yeşilspor","Kartalspor","1923 FK","Doğanspor","Şimşekspor","Ovaspor","Kalespor"];

const keepUpper=new Set(["FK","SK","A.Ş.","İFA","TKİ","AVS","AS"]);
function titleCase(text:string){
 return text.split(" ").map(word=>keepUpper.has(word)||/\d/.test(word)&&word.length<=4?word:
   word.toLocaleLowerCase("tr").replace(/^./,ch=>ch.toLocaleUpperCase("tr"))).join(" ");
}
function hash(...values:number[]){
 let x=0x811c9dc5;
 for(const v of values)x=Math.imul(x^v,0x01000193)>>>0;
 x^=x>>>15;x=Math.imul(x,0x2c1b3c6d)>>>0;x^=x>>>12;
 return x>>>0;
}
function textHash(text:string){let h=0;for(const ch of text)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;return h;}
const slug=(text:string)=>text.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");


interface Generated {leagues:League[];clubs:RealClub[];players:RealPlayer[]}

/** Bir kulübe kademe düzeyine uygun, kurgusal bir kadro üretir. */
function squad(club:RealClub,tier:number,taken:Set<string>,seed:number):RealPlayer[]{
 const real=realSquads[club.name];
 if(real&&real.players.length>=16&&real.players.some(row=>row[1]==="KL"))return realSquad(club,tier,real,taken);
 const size=tier<=4?24:tier===5?21:19;
 const keepers=tier<=5?3:2;
 const defenders=Math.round((size-keepers)*.36),mids=Math.round((size-keepers)*.38);
 const shape=[...Array(keepers).fill("KL"),...Array(defenders).fill("DF"),...Array(mids).fill("OS"),
   ...Array(size-keepers-defenders-mids).fill("FV")] as string[];
 const base=[0,64,57,51,46,41,36][tier]??34;
 const clubLevel=(hash(seed,7)%9)-4;
 const foreign=tier===2?.18:tier<=4?.04:0;
 return shape.map((position,i)=>{
   const id=`${club.id}-p${i+1}`;
   const h=hash(seed,i,31);
   const age=tier===5?17+h%8:tier>=6?17+h%16:18+h%17;
   const {name,nationality}=uniqueName(seed*97+i*13+1,"TUR",taken,foreign);
   const starter=i<keepers?i===0:(i-keepers)%3!==2;
   const ability=Math.max(22,Math.min(78,base+clubLevel+(starter?3:-4)+(h>>>8)%7-3+(age<20?-3:age>31?-2:0)));
   const growth=age<=19?10+(h>>>12)%12:age<=22?5+(h>>>12)%9:age<=26?1+(h>>>12)%5:0;
   const month=1+(h>>>4)%12,day=1+(h>>>9)%28;
   return {id,clubId:club.id,name,nationality,position,shirtNumber:i+1,
     birthDate:`${2026-age}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`,
     source:"DD27 üretimi",sourceIdentity:"dd27-generated",
     generated:{ability,potential:Math.min(90,ability+growth)}};
 });
}

/** Wikipedia'dan alınan gerçek kadro; yetenek, eşleşen OpenFootballBase kartından ya da lig seviyesinden tahmin edilir. */
function realSquad(club:RealClub,tier:number,real:{asOf:string;source?:string;players:(number|string|null)[][]},taken:Set<string>):RealPlayer[]{
 const base=[0,64,56,51,46,41,36][tier]??34;
 const used=new Set<number>();
 return real.players.map((row,i)=>{
   const [num,position,nationality,name,birthDate,card,value]=row as [number|null,string,string,string,string,number|null,number|null];
   taken.add(name);
   const h=hash(textHash(club.id),i,17);
   const birth=birthDate&&/^\d{4}-\d{2}-\d{2}$/.test(birthDate)?birthDate:"";
   const age=birth?Math.max(15,2026-Number(birth.slice(0,4))):0;
   const ability=Math.round(card&&card>45?base*.55+card*.45+2:base+(h%9)-4+(nationality!=="TUR"?2:0));
   const growth=!age?3:age<=19?10+h%10:age<=22?5+h%8:age<=26?1+h%5:0;
   const shirt=num!==null&&!used.has(num)?num:undefined;
   if(shirt!==undefined)used.add(shirt);
   return {id:`${club.id}-r${i+1}`,clubId:club.id,name,nationality,position,shirtNumber:shirt,birthDate:birth,
     source:`${real.source??"Wikipedia"} kadro listesi (${real.asOf})`,sourceIdentity:"wikipedia",
     generated:{ability:Math.max(30,Math.min(82,ability)),potential:Math.min(90,Math.max(30,Math.min(82,ability))+growth),value:value??undefined}};
 });
}

export function turkishPyramid(existing:Set<string>=new Set()):Generated{
 const leagues:League[]=[];
 const clubs:RealClub[]=[];
 const players:RealPlayer[]=[];
 const taken=new Set<string>();
 const names=new Set([...existing].map(name=>name.toLocaleLowerCase("tr")));
 const add=(league:League,rows:Row[],source=SOURCE)=>{
   leagues.push(league);
   for(const [name,city] of rows){
     const club:RealClub={id:`trp-${slug(league.id)}-${slug(name)}`,leagueId:league.id,name,city,stadium:"",source};
     clubs.push(club);names.add(name.toLocaleLowerCase("tr"));
     players.push(...squad(club,league.tier,taken,textHash(club.id)));
   }
 };
 add({id:"TUR-1L",countryId:"TUR",name:"TFF 1. Lig",tier:2,promote:2,playoff:4,relegate:4},firstLeague);
 add({id:"TUR-2L-B",countryId:"TUR",name:"TFF 2. Lig · Beyaz Grup",tier:3,promote:1,playoff:4,relegate:3},secondWhite);
 add({id:"TUR-2L-K",countryId:"TUR",name:"TFF 2. Lig · Kırmızı Grup",tier:3,promote:1,playoff:4,relegate:2},secondRed);
 third.forEach((rows,i)=>add({id:`TUR-3L-${i+1}`,countryId:"TUR",name:`TFF 3. Lig · ${i+1}. Grup`,tier:4,promote:1,playoff:4,relegate:4},rows));
 pgl.forEach((group,i)=>add({id:`TUR-PGL-${i+1}`,countryId:"TUR",name:`Profesyonelliğe Geçiş Ligi · ${i+1}. Grup`,tier:5,promote:1,playoff:3,
   relegate:4},group.split(";").map(item=>{
   const [province,name]=item.split("|");return [titleCase(name),titleCase(province)] as Row;
 })));
 for(const province of provinces){
   const real=realAmateur[province];
   if(real){
     // Gerçek 2026/27 il ligleri: Süper Amatör grupları ve varsa 1. Amatör grupları.
     real.super.forEach((group,g)=>add({id:`TUR-SAL-${slug(province)}${real.super.length>1?`-${g+1}`:""}`,countryId:"TUR",
       name:`Süper Amatör Lig · ${province}${real.super.length>1?` ${real.groupNames?.[g]??`${g+1}. Grup`}`:""}`,tier:6,promote:1,playoff:0,
       relegate:real.first?.length?1:0,region:province},group.map(name=>[name,province] as Row),`${AMATEUR_REAL} · ${real.source}`));
     real.first?.forEach((group,g)=>add({id:`TUR-1AL-${slug(province)}-${g+1}`,countryId:"TUR",
       name:`1. Amatör Lig · ${province}${real.first!.length>1?` ${real.firstNames?.[g]??`${g+1}. Grup`}`:""}`,tier:7,promote:1,playoff:0,region:province},
       group.map(name=>[name,province] as Row),`${AMATEUR_REAL} · ${real.source}`));
     continue;
   }
   const rows:Row[]=[];
   for(let k=0;rows.length<8&&k<60;k++){
     const suffix=amateurSuffixes[(textHash(province)+k*7)%amateurSuffixes.length];
     const name=`${province} ${suffix}`;
     if(names.has(name.toLocaleLowerCase("tr"))||rows.some(r=>r[0]===name))continue;
     rows.push([name,province]);
   }
   add({id:`TUR-SAL-${slug(province)}`,countryId:"TUR",name:`Süper Amatör Lig · ${province} (temsili)`,tier:6,promote:1,playoff:0,relegate:0,region:province},rows,AMATEUR_SOURCE);
 }
 return {leagues,clubs,players};
}

/** Veritabanına Türk alt liglerini ve 81 ilin amatör liglerini ekler (zaten varsa dokunmaz). Süper Lig'e küme düşme kuralı eklenir. */
export function withTurkishPyramid(db:Database):Database{
 const has=(id:string)=>db.leagues.some(l=>l.id===id);
 if(!db.countries.some(c=>c.id==="TUR"))return db;
 const extra=turkishPyramid(new Set(db.clubs.map(c=>c.name)));
 const leagues=extra.leagues.filter(l=>!has(l.id));
 const ids=new Set(leagues.map(l=>l.id));
 const clubs=extra.clubs.filter(c=>ids.has(c.leagueId));
 const clubIds=new Set(clubs.map(c=>c.id));
 return {...db,
   leagues:[...db.leagues.map(l=>l.id==="TUR-SL"&&l.relegate===undefined?{...l,relegate:3}:l),...leagues],
   clubs:[...db.clubs,...clubs],
   players:[...db.players,...extra.players.filter(p=>clubIds.has(p.clubId))]};
}
