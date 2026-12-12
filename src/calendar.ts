/** Hafta numaralarını Football Manager tarzı oyun takvimi tarihlerine çevirir. */
export function seasonStart(season:number){
  const date=new Date(Date.UTC(season,7,8));
  while(date.getUTCDay()!==6)date.setUTCDate(date.getUTCDate()+1);
  return date;
}

/** Sezonun ilk yarısından sonra 3 haftalık devre arası verilir. */
export function matchDate(season:number,week:number,totalWeeks=34){
  const date=seasonStart(season);
  const winterBreak=week>=Math.floor(totalWeeks/2)?21:0;
  date.setUTCDate(date.getUTCDate()+week*7+winterBreak);
  return date;
}

const long=new Intl.DateTimeFormat("tr-TR",{weekday:"short",day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const short=new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"short",timeZone:"UTC"});

export function formatDate(date:Date){return long.format(date);}
export function formatShort(date:Date){return short.format(date);}
export function contractEnd(until:number){return `30.06.${until}`;}
