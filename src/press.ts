/**
 * Basın toplantıları: maç öncesi ve sonrası. Sorular duruma göre seçilir (maç sonucu, transfer söylentisi,
 * hakem/VAR kararları, derbi, öne çıkan oyuncu, sezon hedefi, sakatlıklar, taktik, yönetim).
 * Cevapların etkisi bilerek küçük ve dengelidir: hiçbir cevap her ölçütte en iyisi değildir.
 */
export type PressTopic="performans"|"transfer"|"hakem"|"derbi"|"oyuncu"|"hedef"|"sakatlik"|"taktik"|"yonetim";
export const topicLabels:Record<PressTopic,string>={performans:"Maç performansı",transfer:"Transfer söylentileri",hakem:"Hakem kararları",
 derbi:"Derbi",oyuncu:"Oyuncu performansı",hedef:"Şampiyonluk / sezon hedefi",sakatlik:"Sakatlıklar",taktik:"Taktik tercihler",yonetim:"Yönetim ilişkileri"};

export interface PressEffect {morale?:number;fans?:number;board?:number;reputation?:number;pressure?:number;player?:number}
export interface PressAnswer {id:string;text:string;tone:string;effect:PressEffect}
export interface PressQuestion {id:string;topic:PressTopic;text:string;playerId?:number;answers:PressAnswer[]}

export interface PressContext {
 kind:"once"|"sonra";
 opponent:string;
 /** Maç sonrası: bizim açımızdan gol farkı. */
 result?:number;
 score?:string;
 derby:boolean;
 refereeIssue?:string;
 star?:{id:number;name:string;rating:number};
 poor?:{id:number;name:string;rating:number};
 rumor?:{id:number;name:string;club:string};
 injured:string[];
 objective:string;
 position:number;
 target:number;
 board:number;
 formation:string;
 plan?:string;
 form:number;
 seed:number;
}

const pick=<T,>(list:T[],seed:number)=>list[Math.abs(seed)%list.length];

export function pressQuestions(ctx:PressContext):PressQuestion[]{
 const q:PressQuestion[]=[];
 const won=(ctx.result??0)>0, lost=(ctx.result??0)<0;
 const behind=ctx.position>ctx.target;
 if(ctx.kind==="sonra"){
  q.push({id:"performans",topic:"performans",text:won?`${ctx.opponent} karşısında ${ctx.score} kazandınız. Takımın oyununu nasıl değerlendiriyorsunuz?`
    :lost?`${ctx.opponent} maçını ${ctx.score} kaybettiniz. Neler yanlış gitti?`:`${ctx.opponent} ile ${ctx.score} berabere kaldınız. Bu sonuç sizi tatmin etti mi?`,
   answers:won?[
    {id:"ovgu",text:"Oyuncularım sahada her şeyi verdi, bu galibiyet onların.",tone:"Takımı öv",effect:{morale:3,fans:1,reputation:1}},
    {id:"temkin",text:"Sonuç güzel ama daha iyi oynamamız gereken anlar vardı.",tone:"Temkinli",effect:{morale:-1,board:1,reputation:1}},
    {id:"iddia",text:"Bu takım her rakibi yenebilir, hedefimiz daha büyük.",tone:"İddialı",effect:{fans:3,morale:1,pressure:4}}]
   :lost?[
    {id:"sorumluluk",text:"Sorumluluk benim. Hataları birlikte düzelteceğiz.",tone:"Sorumluluğu üstlen",effect:{morale:2,board:-1,reputation:1,pressure:-2}},
    {id:"elestiri",text:"Bazı oyuncular sahada istediğimizi vermedi.",tone:"Oyuncuları eleştir",effect:{morale:-4,fans:1,pressure:2}},
    {id:"sakin",text:"Futbolda böyle günler olur, bir sonraki maça odaklanıyoruz.",tone:"Sakin",effect:{fans:-1,morale:1}}]
   :[
    {id:"olumlu",text:"Zor bir deplasmandı, bir puan da değerlidir.",tone:"Olumlu",effect:{morale:1,fans:-1}},
    {id:"memnuniyetsiz",text:"Kazanmak için geldik, bu sonuçtan memnun değilim.",tone:"Memnuniyetsiz",effect:{morale:-1,fans:2,board:1,pressure:2}},
    {id:"gelisim",text:"Oyun olarak gelişiyoruz, sonuçlar gelecek.",tone:"Sabırlı",effect:{reputation:1}}]});
 }else{
  q.push({id:"performans",topic:"performans",text:`${ctx.opponent} maçı öncesi takımın durumu nasıl? ${ctx.form>=2?"Son haftalarda iyi bir seri yakaladınız.":ctx.form<=-2?"Son sonuçlar iyi değil.":""}`.trim(),
   answers:[
    {id:"guven",text:"Takıma güveniyorum, sahaya kazanmak için çıkacağız.",tone:"Kendinden emin",effect:{morale:2,fans:1,pressure:2}},
    {id:"saygi",text:`${ctx.opponent} iyi bir takım, ciddiye alıyoruz.`,tone:"Rakibe saygı",effect:{reputation:1,pressure:-1}},
    {id:"hazirlik",text:"Hafta boyunca iyi çalıştık, planımız hazır.",tone:"Nötr",effect:{morale:1}}]});
 }
 if(ctx.derby)q.push({id:"derbi",topic:"derbi",text:ctx.kind==="once"?`${ctx.opponent} derbisi yaklaşıyor. Taraftarlara mesajınız var mı?`:`Derbi sonrası şehirde hava nasıl olacak?`,
  answers:[
   {id:"ates",text:"Bu şehrin en büyüğü olduğumuzu sahada göstereceğiz.",tone:"Ateşli",effect:{fans:4,morale:1,pressure:3,reputation:-1}},
   {id:"saygi",text:"Derbi bir futbol bayramı, rakibe saygı duyuyoruz.",tone:"Saygılı",effect:{reputation:2,fans:-1}},
   {id:"odak",text:"Bizim için üç puanlık bir maç, odaklanmış durumdayız.",tone:"Odaklı",effect:{morale:1}}]});
 if(ctx.kind==="sonra"&&ctx.refereeIssue)q.push({id:"hakem",topic:"hakem",text:`Maçtaki ${ctx.refereeIssue} hakkında ne düşünüyorsunuz?`,
  answers:[
   {id:"sert",text:"Hakem kararları maçın sonucunu etkiledi, kabul edilemez.",tone:"Hakemi eleştir",effect:{fans:3,morale:1,reputation:-3,board:-1}},
   {id:"yorum",text:"Pozisyonu tekrar izleyeceğim, şu an yorum yapmayacağım.",tone:"Yorum yapma",effect:{reputation:1}},
   {id:"kabul",text:"Hakemler de hata yapabilir, biz kendi işimize bakmalıyız.",tone:"Kabullen",effect:{reputation:2,fans:-2}}]});
 if(ctx.rumor)q.push({id:"transfer",topic:"transfer",playerId:ctx.rumor.id,text:`${ctx.rumor.club} kulübünün ${ctx.rumor.name} ile ilgilendiği konuşuluyor. Satış olacak mı?`,
  answers:[
   {id:"satilik-degil",text:`${ctx.rumor.name} bu takımın önemli bir parçası, satılık değil.`,tone:"Oyuncuya sahip çık",effect:{player:5,fans:2,board:-1}},
   {id:"kapı-acik",text:"Doğru teklif gelirse kulüp olarak değerlendiririz.",tone:"Kapıyı açık bırak",effect:{player:-5,board:2}},
   {id:"yorumsuz",text:"Söylentiler hakkında konuşmuyorum.",tone:"Yorum yapma",effect:{}}]});
 if(ctx.star)q.push({id:"oyuncu",topic:"oyuncu",playerId:ctx.star.id,text:`${ctx.star.name} ${ctx.kind==="sonra"?"bugün":"son maçlarda"} çok iyi oynadı. Onu nasıl değerlendiriyorsunuz?`,
  answers:[
   {id:"ovgu",text:`${ctx.star.name} dünya çapında bir oyuncu olma yolunda.`,tone:"Öv",effect:{player:6,morale:1,pressure:1}},
   {id:"takim",text:"Bireyler değil takım kazanır, herkes iyi iş çıkardı.",tone:"Takımı öne çıkar",effect:{player:-1,morale:2}},
   {id:"beklenti",text:"Ondan daha fazlasını bekliyorum, potansiyeli çok yüksek.",tone:"Daha fazlasını iste",effect:{player:2,pressure:1}}]});
 else if(ctx.poor&&ctx.kind==="sonra")q.push({id:"oyuncu",topic:"oyuncu",playerId:ctx.poor.id,text:`${ctx.poor.name} bugün beklentinin altında kaldı. Formasını korumaya devam edecek mi?`,
  answers:[
   {id:"destek",text:`${ctx.poor.name} bana güvendiğim bir oyuncu, toparlanacak.`,tone:"Destekle",effect:{player:5,fans:-1}},
   {id:"elestiri",text:"Herkes formasını sahada hak etmek zorunda.",tone:"Eleştir",effect:{player:-6,morale:-1,fans:1}},
   {id:"yorumsuz",text:"Oyuncularımı basın önünde tek tek değerlendirmem.",tone:"Yorum yapma",effect:{reputation:1}}]});
 if(ctx.injured.length)q.push({id:"sakatlik",topic:"sakatlik",text:`${ctx.injured.slice(0,2).join(" ve ")} sakat. Bu eksiklik takımı nasıl etkileyecek?`,
  answers:[
   {id:"derinlik",text:"Kadromuz geniş, yerlerini dolduracak oyuncularımız var.",tone:"Kadroya güven",effect:{morale:2,pressure:1}},
   {id:"endise",text:"Önemli eksikler, işimiz zorlaşacak.",tone:"Endişeli",effect:{morale:-2,board:1,pressure:-2}},
   {id:"saglik",text:"Sağlık ekibimiz çok çalışıyor, en kısa sürede dönecekler.",tone:"Nötr",effect:{}}]});
 q.push({id:"hedef",topic:"hedef",text:behind?`Takım şu an ${ctx.position}. sırada, hedefiniz ${ctx.objective.toLocaleLowerCase("tr-TR")}. Hedefin gerisinde misiniz?`:
  `${ctx.position}. sıradasınız. ${ctx.target<=1?"Şampiyonluk":"Sezon hedefi"} konusunda iddialı mısınız?`,
  answers:[
   {id:"iddia",text:ctx.target<=1?"Şampiyonluk için oynuyoruz, bunu saklamıyorum.":"Hedefin de ötesine geçebiliriz.",tone:"İddialı",effect:{fans:3,board:1,pressure:5}},
   {id:"hafta",text:"Haftadan haftaya bakıyoruz, sezon uzun.",tone:"Temkinli",effect:{pressure:-3,fans:-1}},
   {id:"durust",text:behind?"Hedefin gerisindeyiz, bunu düzeltmek benim görevim.":"Doğru yoldayız ama henüz bir şey kazanmadık.",tone:"Dürüst",effect:{board:2,reputation:1}}]});
 q.push({id:"taktik",topic:"taktik",text:`${ctx.formation}${ctx.plan?` ve "${ctx.plan}" planı`:""} tercihiniz eleştiriliyor. Değişiklik düşünüyor musunuz?`,
  answers:[
   {id:"arkasinda",text:"Sistemime inanıyorum ve arkasındayım.",tone:"Kararlı",effect:{morale:1,reputation:1,pressure:1}},
   {id:"esnek",text:"Rakibe göre değişiklik yapabiliriz, esnek bir takımız.",tone:"Esnek",effect:{reputation:1}},
   {id:"geri",text:"Eleştirileri dikkate alıyorum.",tone:"Uzlaşmacı",effect:{fans:1,morale:-1}}]});
 q.push({id:"yonetim",topic:"yonetim",text:ctx.board<40?"Yönetimle ilişkinizin gergin olduğu konuşuluyor. Koltuğunuz sallanıyor mu?":"Yönetimle ilişkileriniz nasıl?",
  answers:[
   {id:"uyum",text:"Başkan ve yönetimle aynı hedefe bakıyoruz.",tone:"Uyumlu",effect:{board:3,fans:-1}},
   {id:"talep",text:"Kadroyu güçlendirmek için daha fazla destek bekliyorum.",tone:"Talepkâr",effect:{board:-3,fans:2,morale:1}},
   {id:"is",text:"Ben işime bakıyorum, gerisi yönetimin kararı.",tone:"Mesafeli",effect:{}}]});
 // Duruma özel sorular önce: performans (+derbi/hakem/transfer/oyuncu/sakatlık) ardından genel sorulardan biri.
 const special=q.filter(x=>!["hedef","taktik","yonetim"].includes(x.id));
 const general=q.filter(x=>["hedef","taktik","yonetim"].includes(x.id));
 const chosen=[...special.slice(0,3)];
 while(chosen.length<3&&general.length){const g=pick(general,ctx.seed+chosen.length);chosen.push(g);general.splice(general.indexOf(g),1);}
 return chosen;
}

/** Seçilen cevapların toplam etkisi (her ölçüt ±8 ile sınırlı). */
export function pressEffect(questions:PressQuestion[],answers:Record<string,string>){
 const total:Required<Omit<PressEffect,"player">>={morale:0,fans:0,board:0,reputation:0,pressure:0};
 const players:Record<number,number>={};
 const chosen:{topic:PressTopic;question:string;answer:string;tone:string}[]=[];
 for(const q of questions){
  const a=q.answers.find(x=>x.id===answers[q.id]);
  if(!a)throw Error("Bütün sorular cevaplanmalı.");
  for(const k of Object.keys(total) as (keyof typeof total)[])total[k]+=a.effect[k]??0;
  if(a.effect.player&&q.playerId!==undefined)players[q.playerId]=(players[q.playerId]??0)+a.effect.player;
  chosen.push({topic:q.topic,question:q.text,answer:a.text,tone:a.tone});
 }
 for(const k of Object.keys(total) as (keyof typeof total)[])total[k]=Math.max(-8,Math.min(8,total[k]));
 return {...total,players,chosen};
}

/** Basın toplantısına katılmamak: yardımcı antrenör gönderilir; medya ilişkisi biraz zarar görür. */
export const skipEffect={morale:0,fans:-1,board:0,reputation:-2,pressure:-1};
