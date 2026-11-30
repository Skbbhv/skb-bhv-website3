// Eindtoets-vragenbank voor de EHBO-theorie. Staat alleen op de server: de browser krijgt vragen zonder antwoorden en
// stuurt de keuzes terug om na te laten kijken (zie api/lead.js).
export const EHBO_TOETS_N = 50;
export const EHBO_TOETS_SLAAG = 0.8;
export const EHBO_TOETS_MAX_POGINGEN = 2; // eerste poging + 1 herkansing
export const EHBO_TOETS_BANK = [
{
"q": "Wat is het doel van eerste hulp?",
"g": "Levens redden, erger voorkomen en herstel bevorderen",
"f": [
"Het slachtoffer zo snel mogelijk naar huis brengen",
"De oorzaak van het ongeval zoeken",
"Het slachtoffer alleen gerust laten"
]
},
{
"q": "Je ziet een ongeval op de snelweg. Wat doe je eerst?",
"g": "Zorgen voor je eigen veiligheid en die van anderen",
"f": [
"Meteen naar het slachtoffer rennen",
"Foto's maken",
"Doorrijden zonder te kijken"
]
},
{
"q": "Welk nummer bel je in Nederland bij een levensbedreigende situatie?",
"g": "112",
"f": [
"0900-8844",
"14 0900",
"911"
]
},
{
"q": "Wat is een teken dat iemand niet normaal ademt?",
"g": "Hijgen of af en toe naar adem snakken",
"f": [
"Rustig en regelmatig ademhalen",
"Lichtjes zuchten",
"Af en toe hoesten"
]
},
{
"q": "Hoe controleer je bij een slachtoffer het bewustzijn?",
"g": "Aanspreken en voorzichtig aanraken",
"f": [
"Hard schudden",
"Water in het gezicht spatten",
"Aan de oren trekken"
]
},
{
"q": "Je vermoedt een nekletsel en het slachtoffer ligt veilig. Wat doe je?",
"g": "Het hoofd en de nek ondersteunen en niet bewegen",
"f": [
"De kin naar de borst drukken",
"Het slachtoffer overeind zetten",
"Het hoofd zo ver mogelijk naar achteren buigen"
]
},
{
"q": "Wat is een belangrijke regel bij het verlenen van eerste hulp?",
"g": "Doe niet meer dan je kunt en weet",
"f": [
"Haal altijd een voorwerp uit een wond",
"Geef altijd medicijnen",
"Verplaats altijd het slachtoffer"
]
},
{
"q": "Waarom blijf je bij een slachtoffer tot de hulpdiensten er zijn?",
"g": "Zodat je de toestand kunt volgen en kunt ingrijpen",
"f": [
"Omdat het verplicht is om te praten",
"Om foto's te maken",
"Je blijft niet, je gaat weg"
]
},
{
"q": "Wat doe je als je een AED ziet hangen en iemand is bewusteloos en ademt niet normaal?",
"g": "De AED laten halen en starten met reanimatie",
"f": [
"Eerst koffie halen",
"Wachten op de ambulance",
"De AED niet gebruiken"
]
},
{
"q": "Waar plak je de elektroden van een AED bij een volwassene?",
"g": "Rechtsboven op de borst en linksonder op de zij",
"f": [
"Beide op de rug",
"Beide op de buik",
"Op de hals"
]
},
{
"q": "Wat doe je met natte kleding voordat je een AED gebruikt?",
"g": "De borst droogmaken",
"f": [
"Niets, het maakt niet uit",
"De AED natmaken",
"De elektroden eerst nat maken"
]
},
{
"q": "Een slachtoffer heeft een pacemaker. Mag je de AED gebruiken?",
"g": "Ja, plak de elektroden niet direct op de pacemaker",
"f": [
"Nee, nooit",
"Alleen met toestemming van de arts",
"Alleen bij kinderen"
]
},
{
"q": "Wat is het doel van borstcompressies?",
"g": "Bloed blijven rondpompen naar hersenen en hart",
"f": [
"De borst warm houden",
"De ademhaling weer op gang brengen",
"Pijn verminderen"
]
},
{
"q": "Hoe lang mag je de reanimatie onderbreken om een AED te bedienen?",
"g": "Zo kort mogelijk",
"f": [
"5 minuten",
"Zo lang als nodig",
"Een halve minuut"
]
},
{
"q": "Wat doe je als er meerdere hulpverleners zijn bij een reanimatie?",
"g": "Wisselen na ongeveer 2 minuten",
"f": [
"Nooit wisselen",
"Allemaal tegelijk de borst indrukken",
"Iemand anders de AED laten sturen zonder te helpen"
]
},
{
"q": "Welke houding is goed voor borstcompressies?",
"g": "Armen gestrekt, schouders boven de borst",
"f": [
"Armen gebogen en zittend ernaast",
"Staand met één hand",
"Op de buik van het slachtoffer"
]
},
{
"q": "Bij welke ademhaling moet je reanimeren?",
"g": "Bij geen normale ademhaling bij een bewusteloos slachtoffer",
"f": [
"Bij elke hoest",
"Bij hikken",
"Bij snurken terwijl het slachtoffer wakker wordt"
]
},
{
"q": "Wat is de eerste stap als een volwassene bewusteloos is en niet normaal ademt?",
"g": "112 bellen of laten bellen en beginnen met borstcompressies",
"f": [
"Water geven",
"In de zijligging leggen",
"Wachten op een arts"
]
},
{
"q": "Wat betekent de stabiele zijligging?",
"g": "Een houding waarbij de vrije luchtweg behouden blijft bij een bewusteloos slachtoffer met normale ademhaling",
"f": [
"Op de rug met opgetrokken knieën",
"Zittend tegen een muur",
"Op de buik met het gezicht naar beneden"
]
},
{
"q": "Hoe lang geef je 1 beademing ongeveer?",
"g": "Circa 1 seconde",
"f": [
"10 seconden",
"30 seconden",
"Zolang je adem inhoudt"
]
},
{
"q": "Waaraan zie je dat je beademing effectief is?",
"g": "De borstkas komt omhoog",
"f": [
"De buik wordt hard",
"Het slachtoffer begint te praten",
"De huid wordt rood"
]
},
{
"q": "Wanneer is de reanimatie bij een baby effectief?",
"g": "Als de borstkas ongeveer een derde van de dikte wordt ingedrukt",
"f": [
"Als je zo hard mogelijk drukt",
"Als je alleen beademt",
"Als je niet drukt"
]
},
{
"q": "Wat is het meest voorkomende teken van ernstige verstikking?",
"g": "Niet kunnen praten of hoesten en grijpen naar de keel",
"f": [
"Hardop hoesten",
"Rustig praten",
"Lachen"
]
},
{
"q": "Een kind verslikt zich in een stuk appel maar kan krachtig hoesten. Wat doe je?",
"g": "Het kind aanmoedigen te hoesten",
"f": [
"Meteen buikstoten geven",
"Rugklappen geven",
"Water laten drinken"
]
},
{
"q": "Wat doe je bij verstikking als 5 rugklappen niet helpen?",
"g": "5 buikstoten geven",
"f": [
"Opnieuw 5 rugklappen en niets anders",
"Beademen",
"Het slachtoffer laten lopen"
]
},
{
"q": "Waar plaats je je vuist bij buikstoten?",
"g": "Boven de navel, onder het borstbeen",
"f": [
"Op de borst",
"Op de rug",
"Op de hals"
]
},
{
"q": "Een zwangere vrouw verslikt zich ernstig. Wat is aan te raden?",
"g": "Borststoten in plaats van buikstoten",
"f": [
"Buikstoten op de navel",
"Niets doen",
"Water drinken"
]
},
{
"q": "Wat doe je als een slachtoffer van verstikking bewusteloos wordt?",
"g": "112 bellen en reanimeren",
"f": [
"Verdergaan met buikstoten",
"In de zijligging leggen",
"Wachten"
]
},
{
"q": "Een bloeding spuit helder rood uit een arm. Wat doe je?",
"g": "Direct stevig druk uitoefenen en 112 bellen",
"f": [
"Een pleister plakken",
"Alleen verbandgaas erop leggen",
"Afwachten"
]
},
{
"q": "Hoe lang oefen je minimaal druk uit op een bloedende wond?",
"g": "Doorgaan tot de bloeding stopt of hulp het overneemt",
"f": [
"1 minuut",
"10 seconden",
"Niet nodig"
]
},
{
"q": "Wat is een drukverband?",
"g": "Een verband dat stevig druk geeft op de wond",
"f": [
"Een los verband",
"Een pleister",
"Een koud kompres"
]
},
{
"q": "Mag je een tourniquet gebruiken?",
"g": "Alleen bij levensbedreigende bloeding aan arm of been als druk niet werkt en je weet hoe",
"f": [
"Altijd bij elke wond",
"Nooit",
"Bij een kleine schaafwond"
]
},
{
"q": "Wat doe je bij een bloedneus?",
"g": "Voorover leunen en de neusvleugels 10 minuten dichtknijpen",
"f": [
"Het hoofd achterover",
"Liggen op de rug",
"De neus snuiten"
]
},
{
"q": "Hoe voorkom je infectie bij een schaafwond?",
"g": "Spoelen met schoon water en afdekken",
"f": [
"Bedekken met vuile doek",
"Aanraken met vuile handen",
"Niets doen"
]
},
{
"q": "Wat doe je met een afgerukt lichaamsdeel (bijv. vinger)?",
"g": "Bewaar het in een schone plastic zak op ijswater en breng het mee naar het ziekenhuis",
"f": [
"Direct in ijs leggen zonder zak",
"Weggooien",
"Opwarmen"
]
},
{
"q": "Wat is een eerste stap bij een brandwond?",
"g": "Koelen met lauw water",
"f": [
"Zalf smeren",
"Blaren doorprikken",
"IJs erop leggen"
]
},
{
"q": "Hoe lang koel je een brandwond maximaal bij een baby of groot oppervlak?",
"g": "Niet te lang, wees alert op onderkoeling",
"f": [
"Een uur",
"Totdat het ijs smelt",
"Niet koelen"
]
},
{
"q": "Welke brandwond is het ernstigst?",
"g": "Een diepe brandwond met wit of verkoold uiterlijk",
"f": [
"Een rode huid",
"Een licht roze plek",
"Een droge schilfering"
]
},
{
"q": "Wat doe je bij een elektrische brandwond?",
"g": "Zorgen dat de stroom uit is en 112 bellen",
"f": [
"Direct aanraken",
"Water erop gooien terwijl de stroom aanstaat",
"Niets doen"
]
},
{
"q": "Wat doe je bij kleding die aan een brandwond kleeft?",
"g": "Laten zitten en niet lostrekken",
"f": [
"Eraf rukken",
"Met een schaar wegtrekken",
"Er olie op doen"
]
},
{
"q": "Je vermoedt een botbreuk van het been. Wat doe je?",
"g": "Het been niet laten belasten en ondersteunen, bel zo nodig 112",
"f": [
"Laten lopen",
"Masseren",
"Rechttrekken"
]
},
{
"q": "Wat is een mitella?",
"g": "Een driehoekige doek om een arm te ondersteunen",
"f": [
"Een type pleister",
"Een soort spalk voor het been",
"Een koud kompres"
]
},
{
"q": "Waarom koel je een verstuikte enkel?",
"g": "Om zwelling en pijn te beperken",
"f": [
"Om hem te verwarmen",
"Om te genezen zonder rust",
"Het hoeft niet"
]
},
{
"q": "Wat is een open fractuur?",
"g": "Een breuk waarbij de wond in contact staat met de buitenlucht",
"f": [
"Een breuk zonder pijn",
"Een gewricht dat uit de kom is",
"Een spierkramp"
]
},
{
"q": "Een slachtoffer van een val heeft pijn in de rug en tintelingen in de benen. Wat doe je?",
"g": "Niet bewegen, 112 bellen",
"f": [
"Overeind helpen",
"Laten lopen",
"Masseren"
]
},
{
"q": "Wat doe je bij een uit de kom geschoten schouder?",
"g": "Niet terugduwen, ondersteunen en medische hulp inschakelen",
"f": [
"Terugduwen",
"Laten bewegen",
"Warm kompres"
]
},
{
"q": "Wat is een teken van een beroerte?",
"g": "Plotselinge verlamming of spraakproblemen",
"f": [
"Langzaam opkomende hoofdpijn",
"Hikken",
"Slaperigheid na eten"
]
},
{
"q": "Wat doe je als iemand een hartinfarct heeft maar bij bewustzijn is?",
"g": "112 bellen en rustig laten zitten",
"f": [
"Laten lopen",
"Laten eten",
"Een koud bad geven"
]
},
{
"q": "Waar staat de S in FAST voor?",
"g": "Speech (spraak)",
"f": [
"Snel",
"Stilte",
"Slapen"
]
},
{
"q": "Iemand heeft een epileptische aanval langer dan 5 minuten. Wat doe je?",
"g": "112 bellen",
"f": [
"Alleen afwachten",
"Water geven",
"Iets tussen de tanden stoppen"
]
},
{
"q": "Wat doe je na een epileptische aanval?",
"g": "Het slachtoffer in de stabiele zijligging leggen en observeren",
"f": [
"Laten rondlopen",
"Meteen laten drinken",
"Op de rug laten liggen"
]
},
{
"q": "Wanneer ga je ervan uit dat iemand een lage bloedsuiker heeft?",
"g": "Bij een diabeet die verward, zweterig en trillerig is",
"f": [
"Bij iemand met koorts",
"Bij iemand die vermoeid is",
"Bij een bloedneus"
]
},
{
"q": "Wat geef je bij een lage bloedsuiker als het slachtoffer niet wakker is?",
"g": "Niets in de mond, 112 bellen",
"f": [
"Suikerwater",
"Brood",
"Frisdrank"
]
},
{
"q": "Wat betekent anafylaxie?",
"g": "Een ernstige, plotselinge allergische reactie",
"f": [
"Een lichte jeuk",
"Een verkoudheid",
"Een spierkramp"
]
},
{
"q": "Wat doe je als iemand flauwvalt door de hitte?",
"g": "Naar een koele plek, liggen met de benen omhoog en laten drinken als hij wakker is",
"f": [
"Laten doorlopen",
"In de zon laten liggen",
"Alcohol geven"
]
},
{
"q": "Wat is het gevaar van hitteberoerte?",
"g": "Een te hoge lichaamstemperatuur die levensbedreigend kan zijn",
"f": [
"Een lichte hoofdpijn",
"Een zonnebrand",
"Alleen vermoeidheid"
]
},
{
"q": "Wat doe je bij onderkoeling?",
"g": "Droge kleding, warme deken en rustig opwarmen",
"f": [
"Direct in warm bad",
"Wrijven met sneeuw",
"Alcohol geven"
]
},
{
"q": "Iemand heeft een chemische stof in het oog. Wat doe je?",
"g": "Minimaal 15 minuten spoelen met water",
"f": [
"Afdekken zonder te spoelen",
"Wrijven",
"Een zalf aanbrengen"
]
},
{
"q": "Bij een vergiftiging door inademing van gas, wat doe je?",
"g": "Slachtoffer naar frisse lucht brengen zonder jezelf in gevaar te brengen",
"f": [
"Zelf het gas inademen",
"Laten blijven waar hij is",
"Water laten drinken"
]
},
{
"q": "Hoe help je een kind met een stuip door koorts?",
"g": "Veilig neerleggen en niets in de mond stoppen",
"f": [
"Vasthouden",
"Onderdompelen in koud water",
"Iets in de mond stoppen"
]
},
{
"q": "Wat is een goede houding voor een misselijk of bewusteloos slachtoffer met normale ademhaling?",
"g": "Stabiele zijligging",
"f": [
"Op de rug",
"Op de buik met het gezicht omlaag",
"Rechtop zittend"
]
},
{
"q": "Je collega krijgt plotseling pijn op de borst die uitstraalt naar de arm. Wat doe je?",
"g": "112 bellen",
"f": [
"Doorwerken",
"Laten wandelen",
"Een bad nemen"
]
}
];
