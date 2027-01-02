// Teksten per categoriepagina, letterlijk uit het SEO document en Paper (pagina 2). Vragen en tekstblokken staan onder de
// producten, met daarna de drie vaste vragen (VASTE_VRAGEN in ./vragen).
import type { CategorieSlug } from "@/config/structure";
import type { Vraag } from "./vragen";
import { LAKENSET_MATRASHOOGTE } from "./specificaties";

export interface Categorietekst {
  /** De kop op de pagina (h1). */
  kop: string;
  regel: string;
  google: { titel: string; omschrijving: string };
  vragen: Vraag[];
  /** Rustig tekstblok helemaal onderaan. */
  tekstblok: { kop: string; tekst: string }[];
}

/** null: staat niet in het ontwerp van V1 en heeft nog geen goedgekeurde tekst. */
export const CATEGORIETEKSTEN: Record<CategorieSlug, Categorietekst | null> = {
  hoofdkussens: {
    kop: "Hoofdkussens",
    regel: "Hoofdkussens voor warme nachten in Suriname. Vergelijk ze op stevigheid, hoogte, verkoeling en ventilatie.",
    google: { titel: "Hoofdkussens kopen in Suriname | SleepStore", omschrijving: "Vergelijk onze hoofdkussens op stevigheid, hoogte en verkoeling. Van memory foam tot ganzenveren. Kom voelen in Hermitage Mall, Paramaribo." },
    vragen: [
      { vraag: "Welk kussen past bij mijn slaaphouding?", antwoord: "Op je rug of zij kun je met al onze kussens terecht. Slaap je op je buik, kies dan het 3D Sense Pillow, het Memory Foam Pillow of het Hotel Verenkussen." },
      { vraag: "Welk kussen is stevig en orthopedisch?", antwoord: "Het OrthiFlex Pillow is ons stevigste kussen. Het heeft drie losse lagen, zodat je zelf de hoogte en stevigheid bepaalt. Zoek je een orthopedisch kussen, begin dan hier." },
      { vraag: "Welke kussens zijn verkoelend?", antwoord: "Het OrthiFlex Pillow en het Memory Foam Pillow hebben een hoes met CryoTex© die koel aanvoelt. Bij het Memory Foam Pillow haal je vulling weg tot de dikte goed is." },
      { vraag: "Wil je een luchtig of juist een vol kussen?", antwoord: "Het 3D Sense Pillow heeft een band rondom die lucht doorlaat en een hoes van percale katoen. Het Hotel Verenkussen heeft een kern van ganzenveren en zachte buitenkamers, voor het gevoel van een goed hotelbed." },
      { vraag: "Kunnen de kussens in de wasmachine?", antwoord: "Het Hotel Verenkussen mag op 40 °C. Van het Memory Foam Pillow was je alleen de hoes, op maximaal 40 °C. Bij het OrthiFlex Pillow was je de hoes volgens het label en het schuim niet. Het 3D Sense Pillow kan niet in de wasmachine. Gebruik daar een kussensloop omheen." },
      { vraag: "Kun je de kussens eerst voelen?", antwoord: "Ja. Kom langs in Hermitage Mall in Paramaribo. Daar kun je de kussens vergelijken en helpen we je kiezen." },
    ],
    tekstblok: [
      { kop: "Een hoofdkussen kopen in Suriname", tekst: "Je ligt elke nacht uren op je kussen. Toch gebruiken veel mensen hetzelfde kussen jarenlang. Is je kussen plat, warm of klonterig, dan is het tijd voor een nieuw. Onze kussens verschillen in hoogte, stevigheid en koelte, zodat je kunt kiezen wat bij jou past." },
      { kop: "Kussens voor een warm klimaat", tekst: "Een kussen dat warmte vasthoudt is in de tropen niet prettig. Daarom vind je bij ons kussens met een hoes die koel aanvoelt en kussens die extra lucht doorlaten. Maak het af met een schone kussensloop van katoen. Je kunt alle kussens bekijken in onze winkel in Hermitage Mall in Paramaribo." },
    ],
  },
  sierkussens: {
    kop: "Sierkussens",
    regel: "Vijf effen kleuren en drie met een zachte glans, van Dutch Caribbean Bedding.",
    google: { titel: "Sierkussens kopen in Suriname | SleepStore", omschrijving: "Luxe sierkussens van Dutch Caribbean Bedding in acht kleuren, van terracotta tot crème. Bestel online of bekijk ze in onze winkel in Paramaribo." },
    vragen: [
      { vraag: "Welke kleuren sierkussens zijn er?", antwoord: "Er zijn acht uitvoeringen: terracotta, groen, olijf, blauw, lichtgrijs en drie met een jacquard stof in grijs, blauw en crème." },
      { vraag: "Waar zijn de sierkussens van gemaakt?", antwoord: "De hoes is geweven van polyester. Bij de effen kleuren zie je de structuur van de stof, met een bies in dezelfde kleur langs de rand. De jacquard kussens hebben een ingeweven patroon dat zacht glanst. Je kiest zelf de vulling: holle vezel of Donszacht. Donszacht is synthetisch en voelt zacht aan zoals dons, maar er zitten geen veren in." },
      { vraag: "Hoe combineer je sierkussens op je bed?", antwoord: "Leg je hoofdkussens achteraan en zet de sierkussens ervoor. Met twee dezelfde kussens oogt je bed rustig. Wil je meer sfeer, combineer dan een effen kleur met een jacquard stof." },
      { vraag: "Kun je op een sierkussen slapen?", antwoord: "Een sierkussen is bedoeld als decoratie. Kies om op te slapen een van onze hoofdkussens." },
    ],
    tekstblok: [
      { kop: "Sierkussens kopen in Suriname", tekst: "Met een paar sierkussens ziet je slaapkamer er meteen verzorgd uit, zoals in een mooi hotel. Ze staan ook goed op de bank of op een stoel. De kussens komen van Dutch Caribbean Bedding, waarvan SleepStore officieel partner is." },
      { kop: "Kies een kleur die bij je beddengoed past", tekst: "Terracotta en olijf staan warm bij bruin en beige. Blauw en grijs passen goed bij wit beddengoed. Bekijk ook onze lakensets, dan maak je in één keer een geheel van je bed. In onze winkel in Hermitage Mall in Paramaribo kun je de kleuren naast elkaar zien." },
    ],
  },
  lakensets: {
    kop: "Bamboekatoen lakensets",
    regel: "Complete lakensets van bamboekatoen, gemaakt voor de tropen.",
    google: { titel: "Bamboekatoen lakensets kopen in Suriname | SleepStore", omschrijving: "Complete lakenset van bamboe en katoen: hoeslaken, bovenlaken en twee kussenslopen. Voor matrassen van 160, 180 en 200 breed." },
    vragen: [
      { vraag: "Is een lakenset van bamboekatoen geschikt voor warme nachten?", antwoord: "Ja. De lakens zijn van 60% bamboe viscose en 40% organisch katoen. De stof voelt zacht en licht aan en laat lucht door." },
      { vraag: "Wat is bamboekatoen?", antwoord: "Bamboekatoen is een mix van viscose uit bamboe en katoen. De bamboe viscose maakt de stof zacht en soepel. Het katoen geeft stevigheid. Door de satijnen weving voelen de lakens glad aan en hebben ze een lichte glans." },
      { vraag: "Wat zit er in de set?", antwoord: "Je krijgt alles om je bed in één keer op te maken: een hoeslaken, een bovenlaken en twee kussenslopen van 50 × 70 cm. Alles heeft dezelfde kleur. Je kiest uit Desert Brown, Ocean Teal en Cloud White." },
      { vraag: "Welke maat heb je nodig?", antwoord: `Meet de breedte van je matras. Er zijn sets voor matrassen van 160, 180 en 200 cm breed. Het hoeslaken heeft extra elastiek en past om matrassen tot ${LAKENSET_MATRASHOOGTE} cm hoog, ook met een topper erop.` },
      { vraag: "Hoe was je de lakenset?", antwoord: "Was de set op maximaal 40 °C. Twijfel je over de kleur of de stof? Kom voelen in onze winkel in Hermitage Mall in Paramaribo. Je kunt ook online bestellen en je set ophalen, of op zaterdag laten bezorgen in Paramaribo." },
    ],
    tekstblok: [
      { kop: "Lakensets kopen in Suriname", tekst: "Veel beddengoed in Suriname is gemaakt voor een koeler land. Daarom verkopen wij lakensets die passen bij ons klimaat. De sets komen van Dutch Caribbean Bedding, waarvan SleepStore officieel partner is. Je koopt in één keer alles wat bij elkaar hoort, dus je hoeft geen losse lakens en slopen te combineren." },
      { kop: "Maak je bed compleet", tekst: "Een lakenset is een goed begin. Slaap je graag onder iets lichts, leg er dan een verkoelend dekbed op. Ben je ook toe aan een nieuw kussen, vergelijk dan onze hoofdkussens. In onze winkel in Hermitage Mall in Paramaribo liggen de stoffen klaar om te voelen." },
    ],
  },
  dekbedden: {
    kop: "Dekbedden",
    regel: "Lichte, ademende dekbedden voor warme nachten en voor slaapkamers met airco.",
    google: { titel: "Dekbed kopen in Suriname | SleepStore", omschrijving: "Lichte en ademende dekbedden voor warme nachten en slaapkamers met airco. Bekijk het Cooling Dekbed en onze katoenen dekbedset." },
    vragen: [
      { vraag: "Is een dekbed niet te warm in Suriname?", antwoord: "Niet als je het goede dekbed kiest. Een dik winterdekbed is hier veel te warm. Een licht dekbed dat lucht doorlaat slaapt juist prettig, met of zonder airco." },
      { vraag: "Wanneer kies je een verkoelend dekbed?", antwoord: "Heb je het snel warm? Dan is het Cooling Dekbed een goede keuze. De stof met CryoTex© voelt koel aan zodra je hem aanraakt en de vulling is licht. Je slaapt er direct onder, als een comforter. Een overtrek is niet nodig." },
      { vraag: "Welk dekbed past bij een slaapkamer met airco?", antwoord: "Slaap je met de airco aan, dan mag je dekbed iets warmer zijn. Het Bamboe Touch Dekbed heeft warmteklasse 2 en is daar geschikt voor." },
      { vraag: "Hebben jullie ook een dekbed van katoen?", antwoord: "Ja. De Deluxe Katoen Percale Dekbedset heeft een buitenkant van 100% percale katoen. Je krijgt er twee bijpassende kussenslopen bij. Ook deze set gebruik je zonder overtrek." },
      { vraag: "Welke maat dekbed past bij je bed?", antwoord: "Voor een matras van 140 of 160 cm breed kies je een dekbed van 200 cm breed. Voor een matras van 180 of 200 cm breed kies je 240 cm. Zo hangt het dekbed aan beide kanten mooi over." },
    ],
    tekstblok: [
      { kop: "Een dekbed kopen in Suriname", tekst: "Veel mensen in Suriname slapen onder een dun laken, omdat een dekbed al snel te warm is. Toch kan een dekbed heerlijk zijn, zolang het licht is en lucht doorlaat. Wij kiezen onze dekbedden daarop uit. Zo is er iets voor wie zonder airco slaapt en voor wie de kamer graag koel zet." },
      { kop: "Dekbed, comforter of deken?", tekst: "Een comforter is een dekbed waar je direct onder slaapt, zonder overtrek. Dat is makkelijk, want je hebt minder te wassen en op te maken. Gebruik je liever een overtrek, dan kun je vaker wisselen van kleur. Bekijk daarvoor onze dekbedovertrekken. Kom gerust langs in Paramaribo om het verschil te voelen." },
    ],
  },
  hoeslakens: {
    kop: "Hoeslakens",
    regel: "Hoeslakens van jersey, percale en satijn, in de maten die je in Suriname nodig hebt.",
    google: { titel: "Hoeslakens kopen in Suriname | SleepStore", omschrijving: "Hoeslakens van jersey, percale en katoensatijn, en waterdichte hoeslakens. Voor matrassen tot 30 cm hoog. Bestel online of kom langs in Paramaribo." },
    vragen: [
      { vraag: "Wat is een jersey hoeslaken?", antwoord: "Jersey is gebreid katoen dat een beetje meerekt. Het zit strak om je matras en je hoeft het niet te strijken. Wil je een dikkere stof, kies dan double jersey. Jersey hebben we ook in kleur, zoals paars." },
      { vraag: "Waarom kies je een percale hoeslaken?", antwoord: "Percale is glad geweven katoen. Het voelt koel en fris aan, zoals het beddengoed in een goed hotel. Een fijne keuze als je het snel warm hebt." },
      { vraag: "Hoe voelt een satijnen hoeslaken?", antwoord: "Onze satijnen hoeslakens zijn van katoen met een satijnen weving. Ze voelen soepel aan en geven je bed een luxe uitstraling." },
      { vraag: "Wanneer is een waterdicht hoeslaken handig?", antwoord: "Een waterdicht hoeslaken houdt vocht tegen en voelt zacht aan door de bovenkant van katoenen jersey. Handig voor kinderen, gasten en verhuur." },
      { vraag: "Welke maat hoeslaken heb je nodig?", antwoord: `Meet de breedte, de lengte en de hoogte van je matras. Onze losse hoeslakens passen om matrassen tot 30 cm hoog.${LAKENSET_MATRASHOOGTE > 30 ? ` Is je matras hoger, bekijk dan onze lakensets. Die passen tot ${LAKENSET_MATRASHOOGTE} cm.` : ""}` },
    ],
    tekstblok: [
      { kop: "Hoeslakens kopen in Suriname", tekst: "Een goed hoeslaken merk je eigenlijk niet. Het blijft strak liggen, voelt prettig aan en laat lucht door. Omdat het hier het hele jaar warm is, hebben we vooral hoeslakens van katoen. Je kiest uit zacht gebreid jersey, glad percale en soepel satijn." },
      { kop: "Katoenen hoeslaken of complete set?", tekst: "Met een los hoeslaken vervang je alleen wat nodig is. Handig als je al mooie slopen of een overtrek hebt. Wil je alles in dezelfde kleur en stof, dan is een complete lakenset makkelijker. Je vindt beide online en in onze winkel in Hermitage Mall in Paramaribo." },
    ],
  },
  dekbedovertrekken: {
    kop: "Dekbedovertrekken",
    regel: "Dekbedovertrekken van katoen, percale en satijn, met bijpassende kussenslopen erbij.",
    google: { titel: "Dekbedovertrek kopen in Suriname | SleepStore", omschrijving: "Dekbedovertrekken van gewassen katoen, percale en katoensatijn. Voor dekbedden van 200 en 240 breed. Bekijk ze online of in Paramaribo." },
    vragen: [
      { vraag: "Wat is een stonewashed dekbedovertrek?", antwoord: "Onze stonewashed overtrekken zijn van 100% gewassen katoen. De stof voelt zacht en heeft een lichte kreuk die erbij hoort. Je hoeft hem dus niet te strijken." },
      { vraag: "Wat is het verschil tussen percale en katoensatijn?", antwoord: "Percale is glad en fris, zoals het Hotel Brata overtrek. Katoensatijn is soepeler en heeft een subtiele glans. Je vindt het bij onze overtrekken met print." },
      { vraag: "Welke maat overtrek heb je nodig?", antwoord: "Neem dezelfde breedte en lengte als je dekbed. Kijk op het label van je dekbed als je de maat niet weet. Heb je nog geen dekbed, kijk dan eerst bij onze dekbedden. Het Cooling Dekbed en de Deluxe Katoen Percale Dekbedset gebruik je zonder overtrek." },
    ],
    tekstblok: [
      { kop: "Dekbedovertrekken kopen in Suriname", tekst: "Met een ander overtrek ziet je slaapkamer er meteen anders uit. Kies een rustige kleur voor een hotelgevoel of een print als je wat meer sfeer wilt. Bij onze overtrekken zitten de kussenslopen erbij, zodat alles bij elkaar past." },
      { kop: "Let in de tropen op de stof", tekst: "Katoen is in een warm klimaat een fijne keuze, omdat het ademt en vocht opneemt. Was je overtrek regelmatig, want in de warmte zweet je meer. Met twee overtrekken kun je makkelijk wisselen. Combineer je overtrek met een hoeslaken in een passende kleur, online of in onze winkel in Paramaribo." },
    ],
  },
  kussenslopen: {
    kop: "Kussenslopen",
    regel: "Losse kussenslopen per twee, om je bed compleet te maken.",
    google: { titel: "Kussenslopen kopen in Suriname | SleepStore", omschrijving: "Kussenslopen van katoen en katoensatijn, per twee stuks. Maat 60 × 70 cm, in wit en andere kleuren. Bestel online of kom langs in Paramaribo." },
    vragen: [
      { vraag: "Welke maat zijn de kussenslopen?", antwoord: "Alle losse kussenslopen zijn 60 × 70 cm. Meet je kussen even na. De sloop mag iets ruimer zijn dan het kussen." },
      { vraag: "Hoeveel slopen krijg je?", antwoord: "Je krijgt altijd twee kussenslopen in dezelfde kleur." },
      { vraag: "Wat is het verschil tussen katoen en katoensatijn?", antwoord: "Onze katoenen sloop is stevig, fris en wit. Katoensatijn is ook katoen, maar anders geweven. Het voelt gladder en heeft een lichte glans." },
      { vraag: "Welke kleuren zijn er?", antwoord: "De katoenen sloop is er in wit. Katoensatijn is er in wit, crème, taupe, roze, donkergroen, antraciet en zwart." },
      { vraag: "Hoe blijft het kussen in de sloop?", antwoord: "De slopen hebben een envelopsluiting. Je stopt het kussen achter een flap van stof, dus er zitten geen knopen of ritsen aan." },
    ],
    tekstblok: [
      { kop: "Kussenslopen kopen in Suriname", tekst: "In de warmte zweet je meer, dus een kussensloop is hier sneller aan vervanging toe. Met een extra paar in de kast wissel je makkelijk, ook als de was nog niet droog is. Onze losse slopen zijn van katoen, dat ademt en vocht opneemt." },
      { kop: "Slopen die bij je bed passen", tekst: "Wit past overal bij. Met een kleur als taupe of donkergroen geef je je bed net wat meer sfeer. Combineer de slopen met een hoeslaken of dekbedovertrek. Twijfel je over de kleur, neem dan een foto van je bed mee naar onze winkel in Hermitage Mall in Paramaribo." },
    ],
  },
  "gift-vouchers": null,
  oplegmatrassen: null,
  "bad-en-beauty": null,
};
