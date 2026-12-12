/** Yeni nesil (regen) ve kurgusal oyuncular için ülkeye göre özgün isim üretici. */
const pools:Record<string,{first:string[];last:string[]}>={
  TUR:{
    first:["Arda","Emir","Kerem","Mert","Efe","Barış","Deniz","Can","Yiğit","Oğuz","Burak","Kaan","Ali","Umut","Berk","Onur",
      "Selim","Tolga","Eren","Yusuf","Alp","Batuhan","Cenk","Doruk","Ege","Furkan","Görkem","Halil","İsmail","Kağan","Koray",
      "Mehmet","Ahmet","Mustafa","Ömer","Poyraz","Rüzgar","Semih","Taha","Uğur","Volkan","Yunus","Zafer","Bora","Çağan","Hakan",
      "Emre","Orkun","Salih","Enes","Bartu","Atakan","Ozan","Cihan","Serkan","Tuna","Kutay","Metehan","Baran","Abdülkadir"],
    last:["Yılmaz","Kaya","Demir","Çelik","Şahin","Aydın","Koç","Arslan","Öztürk","Aksoy","Kurt","Güneş","Yıldız","Doğan","Tekin",
      "Kaplan","Acar","Polat","Erdem","Bulut","Keskin","Çetin","Kılıç","Özdemir","Aslan","Karaca","Uysal","Bozkurt","Er","Yavuz",
      "Ateş","Tunç","Sarı","Turan","Korkmaz","Ekinci","Duman","Altun","Bayram","Sevim","Kocabaş","Akın","Ünal","Gök","Taş",
      "Yücel","Aktaş","Karakaya","Tuncer","Durmaz","Erten","Sönmez","Kahraman","Oral","Işık","Gündoğdu","Ayhan","Özkan"]
  },
  ENG:{
    first:["Harry","Jack","Oliver","George","Charlie","Alfie","Freddie","Archie","Leo","Mason","Jacob","Callum","Kyle","Reece",
      "Jordan","Lewis","Connor","Tyler","Ethan","Ben","Sam","Josh","Luke","Jamie","Ryan","Danny","Owen","Rhys"],
    last:["Smith","Jones","Taylor","Brown","Wilson","Evans","Walker","Wright","Robinson","Thompson","White","Hughes","Edwards",
      "Green","Hall","Wood","Harris","Clarke","Turner","Hill","Cooper","Ward","Morris","Bennett","Gray","Mills","Barnes","Fletcher"]
  },
  ESP:{
    first:["Pablo","Hugo","Álvaro","Diego","Javier","Sergio","Adrián","Mario","Marcos","Iker","Rubén","Raúl","Carlos","Daniel",
      "Alejandro","Unai","Aitor","Gonzalo","Nacho","Borja","Dani","Óscar","Víctor","Jesús"],
    last:["García","Fernández","González","Rodríguez","López","Martínez","Sánchez","Pérez","Gómez","Martín","Ruiz","Díaz",
      "Moreno","Muñoz","Álvarez","Romero","Navarro","Torres","Domínguez","Gil","Vázquez","Serrano","Ramos","Molina"]
  },
  GER:{
    first:["Lukas","Leon","Finn","Jonas","Niklas","Tim","Jan","Felix","Paul","Maximilian","Moritz","Julian","Florian","Kai",
      "Timo","Marvin","Nico","Lennart","Tobias","Fabian","Jannik","Malte"],
    last:["Müller","Schmidt","Schneider","Fischer","Weber","Meyer","Wagner","Becker","Schulz","Hoffmann","Koch","Richter",
      "Klein","Wolf","Schröder","Neumann","Braun","Zimmermann","Krüger","Hartmann","Lange","Werner"]
  },
  ITA:{
    first:["Lorenzo","Matteo","Alessandro","Andrea","Gabriele","Riccardo","Tommaso","Federico","Davide","Nicolò","Simone",
      "Marco","Luca","Giacomo","Filippo","Pietro","Stefano","Daniele","Gianluca","Manuel"],
    last:["Rossi","Russo","Ferrari","Esposito","Bianchi","Romano","Colombo","Ricci","Marino","Greco","Bruno","Gallo","Conti",
      "De Luca","Costa","Giordano","Mancini","Rizzo","Lombardi","Moretti","Barbieri","Fontana"]
  },
  FRA:{
    first:["Lucas","Hugo","Théo","Nathan","Louis","Enzo","Mathis","Jules","Rayan","Adam","Maxime","Kylian","Antoine","Clément",
      "Yanis","Bastien","Romain","Quentin","Ibrahima","Moussa","Sofiane","Kévin"],
    last:["Martin","Bernard","Dubois","Thomas","Robert","Richard","Petit","Durand","Leroy","Moreau","Simon","Laurent","Lefebvre",
      "Michel","Garcia","David","Bertrand","Roux","Vincent","Fournier","Diallo","Traoré","Camara"]
  },
  POR:{
    first:["João","Rodrigo","Tiago","Diogo","Gonçalo","Rafael","Francisco","Martim","Bruno","Nuno","Rúben","André","Pedro","Vitinha"],
    last:["Silva","Santos","Ferreira","Pereira","Oliveira","Costa","Rodrigues","Martins","Jesus","Sousa","Fernandes","Gonçalves",
      "Gomes","Lopes","Marques","Almeida","Ribeiro","Carvalho"]
  },
  NED:{
    first:["Daan","Sem","Lucas","Milan","Levi","Luuk","Thijs","Jesse","Bram","Stijn","Ruben","Jurriën","Teun","Wout"],
    last:["de Jong","Jansen","de Vries","van den Berg","van Dijk","Bakker","Visser","Smit","Meijer","de Boer","Mulder",
      "de Groot","Bos","Vos","Peters","Hendriks","van Leeuwen","Dekker"]
  },
  BRA:{
    first:["Gabriel","Lucas","Matheus","Pedro","Guilherme","Rafael","Felipe","Bruno","Thiago","Vinícius","Gustavo","Leonardo",
      "Caio","Igor","Wesley","Rodrygo","Murilo","Danilo","Endrick","Kauã"],
    last:["Silva","Santos","Oliveira","Souza","Lima","Pereira","Ferreira","Costa","Rodrigues","Almeida","Nascimento","Araújo",
      "Barbosa","Ribeiro","Carvalho","Gomes","Martins","Rocha","Moura","Cardoso"]
  },
  ARG:{
    first:["Santiago","Mateo","Thiago","Benjamín","Joaquín","Tomás","Valentín","Facundo","Agustín","Lautaro","Franco","Nicolás",
      "Matías","Gonzalo","Julián","Enzo","Alexis","Nahuel"],
    last:["González","Rodríguez","Gómez","Fernández","López","Díaz","Martínez","Pérez","Romero","Sosa","Álvarez","Acosta",
      "Benítez","Medina","Herrera","Suárez","Aguirre","Giménez","Molina","Paredes"]
  }
};
const aliases:Record<string,string>={DEU:"GER",PRT:"POR",NLD:"NED",SCO:"ENG",WAL:"ENG",NIR:"ENG",IRL:"ENG",
  MEX:"ESP",COL:"ESP",URU:"ARG",URY:"ARG",CHL:"ARG",AUT:"GER",CHE:"GER",SUI:"GER",BEL:"NED"};
const mixed=["TUR","ENG","ESP","GER","ITA","FRA","POR","NED","BRA","ARG"];

function hash(value:number){
  let x=(value|0)^0x9e3779b9;
  x=Math.imul(x^(x>>>16),0x85ebca6b);
  x=Math.imul(x^(x>>>13),0xc2b2ae35);
  return (x^(x>>>16))>>>0;
}

/** Ülke koduna göre deterministik isim ve milliyet üretir. */
export function generateName(seed:number,country="TUR",foreignShare=.18){
  const roll=hash(seed*31+7)/4294967296;
  const home=aliases[country]??country;
  const nation=pools[home]&&roll>=foreignShare?home:mixed[hash(seed+11)%mixed.length];
  const pool=pools[nation]??pools.TUR;
  const first=pool.first[hash(seed*7+3)%pool.first.length];
  const last=pool.last[hash(seed*13+5)%pool.last.length];
  return {name:`${first} ${last}`,nationality:nation};
}

/** Mevcut isimlerle çakışmayan özgün bir isim döndürür. */
export function uniqueName(seed:number,country:string,taken:Set<string>,foreignShare=.18){
  for(let attempt=0;attempt<40;attempt++){
    const result=generateName(seed+attempt*104729,country,foreignShare);
    if(!taken.has(result.name)){taken.add(result.name);return result;}
  }
  const result=generateName(seed,country,foreignShare);
  taken.add(result.name);
  return result;
}
