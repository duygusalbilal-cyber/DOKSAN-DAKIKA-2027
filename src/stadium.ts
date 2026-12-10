import type {Career,Match} from "./engine";

export function matchVenue(c:Career,m:Match,fans=65,upgrade=0){
  const home=c.clubs.find(club=>club.id===m.home);
  const away=c.clubs.find(club=>club.id===m.away);
  const knownCapacity=home?.stadiumCapacity;
  const capacity=Math.max(500,Math.min(150000,(knownCapacity??15000)+upgrade*2200));
  const attraction=((home?.strength??55)+(away?.strength??55)-110)/450;
  const occupancy=Math.min(.99,Math.max(.22,.36+fans/180+attraction+(m.competition?.startsWith("cup:")?.08:0)));
  const attendance=Math.round(capacity*occupancy);
  const price=Math.round(9+Math.max(0,(home?.strength??55)-50)*.32);
  return {
    name:home?.stadium||"Stadyum adı bilinmiyor",knownCapacity,attendance,
    gate:attendance*price,homeEdge:.012+Math.log10(1+attendance)/300
  };
}
