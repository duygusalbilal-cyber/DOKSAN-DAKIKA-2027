/**
 * 2026/27 il amatör ligleri: yerel basında yayımlanan kura listelerinden derlenen gerçek kulüpler.
 * Listede olmayan iller için oyun temsili kulüpler üretir. Kadrolar oyun tarafından üretilir.
 */
export interface ProvinceLeagues {source:string;super:string[][];groupNames?:string[];first?:string[][];firstNames?:string[]}

export const realAmateur:Record<string,ProvinceLeagues>={
  "Düzce":{source:"Düzce ASKF / yerel basın (Aralık 2026)",
    super:[["Düzce 1905 Spor","Çilimli Belediyespor","81 Ayyıldızspor","Beyköy Belediyespor","Karadeniz Kaynaşlıspor","Beycilerspor","Gümüşova Belediyespor","Cumayeri Belediyespor"]],
    first:[["Eftenispor","Çamlıspor","Bahçeköyspor","Taraşspor","Kirazlıspor"],
      ["Hacıyakupspor","1982 Akçakocaspor","Düzce Gençlerbirliğispor","Güzelderespor","Kazukoğluspor","Yeni Taşköprüspor"]],
    firstNames:["A Grubu","B Grubu"]},
  "Bursa":{source:"Bursa ASKF kura çekimi (Ekim 2026)",
    super:[["Burgazspor","Çakırlıspor","Gürsuspor","Livanerspor","Maltayspor","Söylemiş Başakspor","Karıncalıspor","Duacınarspor","Altınayak","Çotanakspor"],
      ["Alanyurtspor","Tirilyespor","Yenicespor","Elbeyli Üzümspor","Ovaakçacaspor","Küçükbalıklı Başakspor","Küplüpınar Yeşildağ","Yavuz Selim Gençlerbirliği","Bursa Gençlergücü","Fatihgücü"],
      ["Panayır Güneşspor","Orhangazi Gençlerbirliği","Yavuz Selimspor","Hamitlerspor","Merinosspor","Odunlukspor","Mustafakemalpaşa","Cerrahspor","Vatan Spor","Mudanyaspor"]]},
  "Ankara":{source:"Ankara ASKF kura çekimi (Ekim 2026)",
    super:[["Bala Spor","Beypazarı Belediyespor","Ayaş Spor","Kızılcahamam Belediyespor","Kavaklıdere Spor","Karadeniz Gücü Spor","İstatistik Spor","Mamak Belediyespor","Anadolu Beyi Spor","İmalatıharbiye Spor","TUSAŞ Spor","Çınar Spor"],
      ["Çubuk Spor","Bala Belediyespor","Güdül Belediyespor","Kalaba Spor","Başkent Fatih Spor","Yurtkur Spor","DSİ Spor","MTA Spor","Anadolu Kale Spor","Yenimahalle Belediyespor","Pursaklar Belediyespor","Barış Spor"]]},
  "Bilecik":{source:"Bilecik ASKF teknik toplantısı (Ekim 2026)",
    super:[["Vezirhanspor","Söğütspor","Bozüyükspor","Gülümbespor","Osmaneli Gençlerbirliğispor","Kandillispor","1969 Bilecikspor"],
      ["Karaköyspor","1299 Bilecikspor","Kürespor","Vitraspor","Cihangazispor","Pazaryerispor","Akpınarspor"]],groupNames:["A Grubu","B Grubu"]},
  "Nevşehir":{source:"Nevşehir ASKF kura çekimi (2026)",
    super:[["Hisarspor","Kapadokya Nevşehir Spor","Nevşehir 50 Gençlik ve Spor","Nevşehir Anadolugücü","Nevşehir Belediyespor","Nevşehir Eğitim Gençlik ve Spor","İl Özel İdaresi Gençlikspor"],
      ["Gülşehir Belediye Gençlik ve Spor","Hacıbektaşgücü","Kapadokya Avanosspor","Kozaklıspor","Ortahisar Spor","Özkonak Spor","Ürgüpspor"]],groupNames:["A Grubu","B Grubu"]}
};
