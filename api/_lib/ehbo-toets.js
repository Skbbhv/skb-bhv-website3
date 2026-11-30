// Antwoordsleutel van de EHBO-eindtoets (server-side beoordeling). Gegenereerd uit de vragen in index.html.
export const EHBO_TOETS_SLEUTEL = {
 "1cvde": "Zorgen dat de situatie veilig is",
 "x5bpb0": "Wie je bent, wat er is gebeurd, waar het is en hoeveel slachtoffers",
 "1um1bz8": "Maximaal 10 seconden",
 "103psf7": "Het slachtoffer zo min mogelijk bewegen, tenzij direct gevaar dreigt",
 "ns0jdz": "Om jezelf te beschermen tegen besmetting",
 "1svbaiw": "Bij bewusteloosheid, ernstig letsel of als je twijfelt",
 "3r7lz3": "Rustig praten, uitleggen wat je doet en bij het slachtoffer blijven",
 "1xxlqyv": "5 tot 6 cm",
 "6vr6in": "30:2",
 "138zlp1": "100 tot 120 per minuut",
 "18zo4i1": "Het slachtoffer niet aanraken",
 "idtetq": "In het midden van de borstkas",
 "wwh8wl": "Als de ambulance het overneemt, het slachtoffer normaal ademt of je niet meer kunt",
 "3sm4vq": "Zo snel mogelijk gebruiken",
 "11ssn8y": "Aanmoedigen om te blijven hoesten",
 "1lcx4t8": "5 rugklappen",
 "1p4lcg6": "5 rugklappen en 5 borststoten",
 "cs4imx": "112 bellen en beginnen met reanimeren",
 "e7bypo": "Tussen de schouderbladen",
 "1fmxwqc": "Vuist boven de navel, stevig naar je toe en omhoog trekken",
 "wcs803": "Ernstige verstikking",
 "18ss6l0": "Direct druk uitoefenen op de wond",
 "1lh7lva": "Extra verband erbovenop leggen en blijven drukken",
 "17bujfs": "Het voorwerp laten zitten en er verband omheen leggen",
 "weqas9": "Voorover leunen en de neus ongeveer 10 minuten dichtknijpen",
 "10rtj00": "Het been hoog leggen en het slachtoffer laten liggen",
 "93269x": "Spoelen met schoon kraanwater",
 "12jssh6": "Bleek, koud, zweterig en snelle ademhaling",
 "1shabvr": "10 tot 20 minuten",
 "1fgtxxn": "Niet doorprikken",
 "1uynfrx": "Lauw stromend water",
 "154xo0g": "Een brandwond in het gezicht",
 "15f87x2": "Vlammen doven door het slachtoffer te laten rollen of met een deken te bedekken",
 "mk72ws": "Kleding verwijderen en lang met water spoelen",
 "1ebwp1j": "Steriel niet-plakkend verband of schone huishoudfolie",
 "8v3iep": "De arm ondersteunen en zo min mogelijk laten bewegen",
 "1y5h7m8": "De wond losjes met steriel verband afdekken",
 "6w4i6x": "Rust, koelen, comprimeren, hoog leggen",
 "4j3ee2": "Alleen als er direct gevaar is",
 "1unjdqr": "Een mitella of driehoeksdoek",
 "8vai09": "Het kompres met een doek ertussen",
 "c2bkwe": "Pijn, zwelling en afwijkende stand",
 "18lefs8": "Face (gezicht)",
 "1qachgr": "Stabiele zijligging en 112 bellen",
 "15s3gw6": "Gevaarlijke voorwerpen wegruimen en niets in de mond stoppen",
 "1sjc2ke": "Snelle suikers, bijvoorbeeld druivensuiker of frisdrank met suiker",
 "v8jw8f": "Arm",
 "1683f3h": "Drukkende pijn op de borst",
 "18cn1es": "Ze omhoog houden",
 "fi4a3w": "Verpakking pakken en 112 of de huisarts bellen voor advies",
 "ab2hff": "Minimaal 15 minuten",
 "ohlq6y": "Gezwollen tong en benauwdheid",
 "1q48ojb": "In de buitenkant van het bovenbeen",
 "ia1tqr": "Het slachtoffer laten braken",
 "gidjvk": "Kleding verwijderen en lang spoelen met water",
 "15es1wd": "Zodat hulpverleners weten wat het was",
 "19nqvfk": "5 beademingen",
 "13glb4": "Twee vingers of twee duimen",
 "r42bl": "5 rugklappen en 5 borststoten",
 "1es44ts": "Niet afkoelen met koud water en zo nodig de huisarts bellen",
 "1sokc1w": "5",
 "omd2hy": "Ongeveer een derde van de dikte van de borstkas",
 "l45unb": "Volwassen elektroden gebruiken"
};
export const EHBO_TOETS_N = 50;
export const EHBO_TOETS_SLAAG = 0.8;

export function beoordeelEhboToets(antwoorden) {
  if (!Array.isArray(antwoorden)) return null;
  const gezien = new Set(); let goed = 0;
  for (const a of antwoorden.slice(0, 80)) {
    if (!Array.isArray(a)) continue;
    const [h, t] = a;
    if (typeof h !== 'string' || !(h in EHBO_TOETS_SLEUTEL) || gezien.has(h)) continue;
    gezien.add(h);
    if (EHBO_TOETS_SLEUTEL[h] === t) goed++;
  }
  return { totaal: gezien.size, goed, geslaagd: gezien.size >= EHBO_TOETS_N && goed >= Math.ceil(gezien.size * EHBO_TOETS_SLAAG) };
}
