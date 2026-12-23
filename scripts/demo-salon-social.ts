import type { Block } from "./demo-doc";

/** Made-up social media work for Salon Miodowa (demo). `date` counts days from today; `quote` must be in the text. */
export type SocialItem = {
  title: string;
  format: "reel" | "post" | "carousel" | "story";
  platforms: ("instagram" | "tiktok" | "facebook")[];
  status: "draft" | "in_review" | "changes_requested" | "approved" | "published";
  date: number | null;
  time?: string;
  blocks: Block[];
  comments?: { quote?: string; body: string; hoursAgo: number; replies?: string[]; resolved?: boolean }[];
};

export const SALON_CONTENT: SocialItem[] = [
  {
    title: "3 błędy przy suszeniu włosów",
    format: "reel", platforms: ["instagram", "tiktok"], status: "in_review", date: 2, time: "18:00",
    blocks: [
      ["h", "Hook (pierwsze 3 sekundy)"], ["p", "Tak suszysz włosy? To dlatego się puszą."],
      ["h", "Scenariusz"],
      ["p", "Ujęcie 1: suszarka tuż przy włosach. Lektor: Błąd pierwszy, za blisko. Trzymaj suszarkę około 20 centymetrów od głowy."],
      ["p", "Ujęcie 2: suszenie pod włos. Lektor: Błąd drugi, zły kierunek. Susz od nasady do końców."],
      ["p", "Ujęcie 3: gorący nawiew na końcówki. Lektor: Błąd trzeci, brak chłodnego nawiewu na koniec."],
      ["h", "Tekst na ekranie"], ["li", "Za blisko"], ["li", "Pod włos"], ["li", "Bez chłodnego nawiewu"],
      ["h", "Opis"], ["p", "Który błąd robisz najczęściej? Napisz w komentarzu."],
      ["h", "Hashtagi"], ["p", "#wlosy #suszeniewlosow #fryzjer"],
    ],
  },
  {
    title: "Jak przygotować się do koloryzacji",
    format: "carousel", platforms: ["instagram", "facebook"], status: "in_review", date: 5, time: "12:00",
    blocks: [
      ["h", "Slajd 1 (okładka)"], ["p", "Farbowanie w tym tygodniu? Przeczytaj przed wizytą."],
      ["h", "Slajd 2"], ["p", "Weź zdjęcie koloru, który Ci się podoba. Jedno zdjęcie mówi więcej niż nazwa odcienia."],
      ["h", "Slajd 3"], ["p", "Powiedz nam, czym były farbowane włosy w ostatnim roku. Od tego zależy efekt."],
      ["h", "Ostatni slajd (wezwanie do działania)"], ["p", "Zapisz ten post i umów wizytę przez SMS."],
      ["h", "Opis"], ["p", "Dobra koloryzacja zaczyna się od rozmowy."],
      ["h", "Hashtagi"], ["p", "#koloryzacja #farbowanie"],
    ],
  },
  {
    title: "Metamorfoza: z długich na boba",
    format: "reel", platforms: ["instagram", "tiktok", "facebook"], status: "changes_requested", date: 4, time: "19:00",
    blocks: [
      ["h", "Hook (pierwsze 3 sekundy)"], ["p", "30 centymetrów mniej. Zobacz, co się stało."],
      ["h", "Scenariusz"], ["p", "Ujęcie 1: włosy przed, tył głowy."], ["p", "Ujęcie 2: pierwsze cięcie, zbliżenie na nożyczki."], ["p", "Ujęcie 3: gotowa fryzura, obrót fotela."],
      ["h", "Opis"], ["p", "Zapisy do końca miesiąca z rabatem 20%."],
    ],
    comments: [
      { quote: "Zapisy do końca miesiąca z rabatem 20%.", body: "Nie robimy teraz rabatów. Proszę to usunąć.", hoursAgo: 20 },
      { quote: "30 centymetrów mniej.", body: "Super początek!", hoursAgo: 21, replies: ["Dzięki, zostawiamy."], resolved: true },
    ],
  },
  {
    title: "Godziny otwarcia w Nowy Rok",
    format: "post", platforms: ["facebook", "instagram"], status: "approved", date: 7, time: "10:00",
    blocks: [["h", "Tekst na grafice"], ["p", "1 stycznia odpoczywamy"], ["h", "Opis"], ["p", "Wracamy 2 stycznia o 9:00. Termin możesz zarezerwować SMS-em także wtedy, gdy salon jest zamknięty."]],
  },
  {
    title: "Kulisy: poranek w salonie",
    format: "story", platforms: ["instagram"], status: "approved", date: 1, time: "08:30",
    blocks: [["h", "Klatka 1"], ["p", "Ekspres do kawy: Najpierw to."], ["h", "Klatka 2"], ["p", "Stanowisko pracy: Teraz możemy zaczynać."], ["h", "Naklejka lub link"], ["p", "Ankieta: kawa czy herbata do strzyżenia?"]],
  },
  {
    title: "Jak często podcinać końcówki",
    format: "reel", platforms: ["instagram", "tiktok"], status: "published", date: -4, time: "18:00",
    blocks: [["h", "Hook (pierwsze 3 sekundy)"], ["p", "Zapuszczasz włosy i omijasz fryzjera? Błąd."], ["h", "Scenariusz"], ["p", "Lektor: Rozdwojona końcówka pęka coraz wyżej. Wystarczy podciąć ją co 8 do 12 tygodni."], ["h", "Opis"], ["p", "Kiedy było Twoje ostatnie podcięcie?"]],
  },
  {
    title: "Umów wizytę przez SMS",
    format: "post", platforms: ["facebook"], status: "published", date: -9, time: "11:00",
    blocks: [["h", "Tekst na grafice"], ["p", "Napisz SMS. Odpowiemy od razu."], ["h", "Opis"], ["p", "Nie musisz dzwonić w godzinach pracy. Napisz, jaki termin Ci pasuje."]],
  },
  {
    title: "Pielęgnacja kręconych włosów",
    format: "reel", platforms: ["tiktok"], status: "draft", date: 12,
    blocks: [["h", "Hook (pierwsze 3 sekundy)"], ["p", "Kręcone włosy czeszesz na sucho? Przestań."], ["h", "Scenariusz"], ["p", ""]],
  },
];

/** Followers today and roughly how many come each day. */
export const SALON_CHANNELS = [
  { network: "instagram", handle: "salon.miodowa.demo", followers: 2480, perDay: 9 },
  { network: "tiktok", handle: "salon.miodowa.demo", followers: 1130, perDay: 14 },
  { network: "facebook", handle: "Salon Miodowa (demo)", followers: 860, perDay: 2 },
] as const;
