// Recensies van klanten, woordelijk overgenomen uit Paper (onderdeel Recensieblok). De teksten zijn van de klanten zelf:
// niet verbeteren, niet inkorten. Nooit in gestructureerde data zetten.
import type { Recensie } from "./types";

export const RECENSIES: Recensie[] = [
  { naam: "Max Karto", bron: "Facebook, december 2026", tekst: "Hoge kwaliteit producten! 💯 Kussens en verkoelings deken…perfecte aanraderr! Materiaal voelt super lekker aan!😆" },
  { naam: "Romario Sahai", bron: "Facebook, september 2026", tekst: "Supergoede service en producten van topkwaliteit die zorgen voor een goede nachtrust! ⭐️⭐️⭐️⭐️⭐️" },
  { naam: "Soem Choy", bron: "Facebook, augustus 2026", tekst: "Super tevreden ermee Goeie kussens en cooling deken Mag niet klagen Voor degene die twijfelen, u hoef niet bang te zijn ervoor Het is super comfy Service is goed en vriendelijk Keep going with the good service Mvg, Soem Choy" },
  { naam: "Maryshella Pijpers - Kromowitono", bron: "Facebook, augustus 2026", tekst: "Vertrouwen in kwaliteit!❤" },
  { naam: "Blom-Widjaja Gina", bron: "Facebook, mei 2026", tekst: "Tijdens mijn vakantie heb ik daar een bezoek gebracht. Mooie winkel met kwalitatief hele mooie spullen. De dame die in de winkel staat is heel lief en denkt mee. Ik heb een complete lakens et gekocht en nog aantal kleine spulletjes. Heel veel plezier ervan. Alles in die winkel ademt naar kwaliteit. Eerst volgende keer dat ik weer in Su ben word dat mijn favoriete uitje..." },
  { naam: "Stéfanie Deygoo", bron: "Facebook, april 2026", tekst: "Super store! Ik had heel veel last van mijn rug en nek. Heb de items gekocht en echt heerlijk geslapen!😇" },
  { naam: "Clearens Takwid", bron: "Trustindex, april 2026", tekst: "Waard voor je geld\nGoede ervaring met SleepStore. Het product voelt van hoge kwaliteit. Klantenservice reageerde vriendelijk op mijn vragen. Zeker een aanrader!" },
  { naam: "Ngwena Banjo", bron: "Facebook, april 2026", tekst: "Super comfortabel en het perfecte kussen" },
  { naam: "Graciëlle Hew A Kee", bron: "Trustindex, april 2026", tekst: "Het kussen dat alle slaapproblemen oplost\nUitstekende ondersteuning van zowel mijn nek, mijn schouders, als mijn rug. Ik heb altijd een love-hate relationship gehad met kussens in het verleden…. 1 dag slaap je lekker en 1 dag sta je met nekpijn op. Dit is het eerste kussen waarop ik al langer dan een week nu HEERLIJK slaap en volledig uitgerust wakker wordt. Vermeldenswaardig is ook dat ik tijdens mijn menstruatie zonder de ‘reguliere’ spanningen in mijn nek en hoofd ben opgestaan…. Dit kussen doet dus echt wonderen." },
  { naam: "Catherine Djojo", bron: "Facebook, maart 2026", tekst: "Vriendelijk & vlot! “SleepStore aanrader! Klantenservice top en het verkoelend dekbed is echt een must. Tipje: weet je niet welk cadeau je moet geven ? Bij SleepStore vind je altijd iets dat iemand letterlijk een betere nachtrust geeft.”" },
  { naam: "Irwin Wist", bron: "Facebook, november 2025", tekst: "De hele aardige mevrouw in de winkel is geen verkoopster of caissière maar klantadviseuse. Zij denkt met je mee en that’s a rare commodity these days!💝" },
  { naam: "Wendy Tjon", bron: "Facebook, september 2025", tekst: "Ik ben tevreden met het beddengoed van sleepstore. Je krijgt er waarde voor je geld en het personeel is super vriendelijk. Kortom een aanwinst." },
  { naam: "Jane Alladin", bron: "Facebook, augustus 2025", tekst: "Super tevreden met de kwaliteit en de service ☺️ Ik kan aangeven dat ik het de moeite waard vind te betalen voor iets waar ik zeer tevreden mee ben en niet te vergeten zoals het is aangegeven dat het van goede kwaliteit is , dat het inderdaad ook zo is!! Keep it up sleepstore Suriname 👌" },
  { naam: "Alanis Gummels", bron: "Facebook, februari 2025", tekst: "Topkwaliteit beddengoed en super service! Je voelt meteen het verschil – zacht, luxe en mooi afgewerkt. Echt een aanrader!" },
  { naam: "Anthony Liu", bron: "Facebook, februari 2025", tekst: "Friendly staff and good quality products. Will be back for sure once they restock with the colors I’m looking for" },
  { naam: "Chelle WH", bron: "Facebook, januari 2025", tekst: "Wat een prachtige winkel! Het aanbod is schitterend, zoveel goede opties van mooie kwaliteit, dat het bijna moeilijk is om te kiezen. Het personeel denkt echt met je mee en geeft eerlijk advies, wat het winkelen extra fijn maakt. Superblij met mijn aankoop en ik kom zeker snel terug. Absolute aanrader – dankjewel, Sleepstore!" },
  { naam: "Rachelle Bean", bron: "Facebook, januari 2025", tekst: "Topservice en kwaliteit bij Sleep Store Suriname! Het personeel is ontzettend behulpzaam en neemt echt de tijd om je te adviseren." },
];

/** Het cijfer en het aantal staan zo in Paper en in de opdracht. Ze worden nergens uit berekend. */
export const SCORE = { cijfer: "4.9/5", aantal: 19, klanten: "10.000+" } as const;

/** Op de homepage hooguit tien kaarten; daarna volgt de tegel "Alle recensies". */
export const HOMEPAGE_RECENSIES = RECENSIES.slice(0, 10);
