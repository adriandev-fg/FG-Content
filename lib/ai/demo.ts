import { addDays, today } from "../dates";
import type { Incoming } from "./ingest";
import type { Store } from "./store";
import { isOpen, type Agent, type AgentChannel, type Conversation, type NeedsReason, type Turn } from "./types";

/**
 * Made-up agents and conversations. `npm run dev:demo` keeps them in this process's memory: nothing is
 * read from or written to the shared database, a restart brings them back, and every AI page says the data
 * is made up. scripts/seed-ai-demo.ts puts the same ones in the database, under businesses named "(demo)".
 */

const SALON = "00000000-0000-4000-8000-00000000000a";
const GARAGE = "00000000-0000-4000-8000-00000000000b";
export const DEMO_BUSINESSES = [
  { id: SALON, name: "Salon Miodowa (demo)", hasAi: true },
  { id: GARAGE, name: "Auto Rondo (demo)", hasAi: true },
];

const agent = (n: number, business_id: string, name: string, channel: AgentChannel, external_id: string, purpose: string): Agent => ({
  id: `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`,
  business_id,
  name,
  channel,
  external_id,
  purpose,
  paused_at: null,
  created_at: `${addDays(today(), -100)}T09:00:00Z`,
});

type Say = [who: "a" | "c", text: string];
type Script = {
  agent: number;
  weight: number;
  outcome: string;
  needs?: NeedsReason;
  subject?: string;
  outbound?: boolean;
  /** An appointment this many days after the talk. */
  visit?: number;
  summary: (v: string) => string;
  say: (name: string, v: string) => Say[];
};

const SCRIPTS: Script[] = [
  {
    agent: 0, weight: 5, outcome: "booked", visit: 2,
    summary: (v) => `Nowa wizyta: strzyżenie i modelowanie, ${v}. Potwierdzenie wysłane SMS-em.`,
    say: (n, v) => [["a", "Dzień dobry, Salon Miodowa, tu asystent AI. W czym mogę pomóc?"], ["c", "Dzień dobry, chcę się umówić na strzyżenie z modelowaniem."], ["a", `Najbliższy wolny termin to ${v}. Czy pasuje?`], ["c", "Tak, pasuje."], ["a", "Na jakie imię zapisać wizytę?"], ["c", n], ["a", `Zapisane: ${v}, strzyżenie z modelowaniem. Potwierdzenie przyjdzie SMS-em. Do zobaczenia!`]],
  },
  {
    agent: 0, weight: 2, outcome: "rescheduled", visit: 4,
    summary: (v) => `Wizyta przełożona na ${v}.`,
    say: (_n, v) => [["a", "Dzień dobry, Salon Miodowa, tu asystent AI. W czym mogę pomóc?"], ["c", "Dzień dobry, czy mogę przełożyć jutrzejszą wizytę?"], ["a", `Tak. Wolny termin to ${v}. Czy pasuje?`], ["c", "Tak, poproszę."], ["a", `Przełożone na ${v}. Poprzedni termin jest zwolniony.`]],
  },
  {
    agent: 0, weight: 1, outcome: "transferred", needs: "transfer_failed",
    summary: () => "Pytanie o efekt farbowania z zeszłego tygodnia. Agent próbował połączyć z salonem, ale nikt nie odebrał. Prośba o telefon.",
    say: () => [["a", "Dzień dobry, Salon Miodowa, tu asystent AI. W czym mogę pomóc?"], ["c", "Kolor po farbowaniu wyszedł za ciemny. Chcę porozmawiać z kimś z salonu."], ["a", "Rozumiem, już łączę z salonem."], ["a", "Nikt teraz nie odbiera. Przekażę sprawę i ktoś z salonu oddzwoni."], ["c", "Dobrze, czekam na telefon."]],
  },
  {
    agent: 0, weight: 2, outcome: "answered",
    summary: () => "Pytanie o godziny otwarcia i parking. Agent podał obie informacje.",
    say: () => [["a", "Dzień dobry, Salon Miodowa, tu asystent AI. W czym mogę pomóc?"], ["c", "Do której jesteście dziś otwarci? I czy jest parking?"], ["a", "Dziś do 19:00. Parking dla klientów jest za budynkiem, wjazd od podwórza."], ["c", "Super, dziękuję."]],
  },
  {
    agent: 1, weight: 5, outcome: "booked", visit: 3,
    summary: (v) => `Nowa wizyta: podcięcie grzywki, ${v}.`,
    say: (n, v) => [["c", "Hej, macie coś wolnego w tym tygodniu? Chodzi tylko o podcięcie grzywki"], ["a", `Tak, wolny termin to ${v}. Czy pasuje?`], ["c", "super, a co jak się spóźnię 5 minut?"], ["a", "Spóźnienie do 10 minut jest w porządku. Na jakie imię zapisać?"], ["c", n], ["a", `Potwierdzam podcięcie grzywki: ${v}. Przypomnienie wyślemy dzień wcześniej.`]],
  },
  {
    agent: 1, weight: 3, outcome: "answered", outbound: true,
    summary: (v) => `Przypomnienie o wizycie (${v}). Obecność potwierdzona.`,
    say: (_n, v) => [["a", `Przypominamy o wizycie w Salonie Miodowa: ${v}. Odpisz TAK, żeby potwierdzić.`], ["c", "TAK"], ["a", "Dziękujemy, do zobaczenia!"]],
  },
  {
    agent: 1, weight: 1, outcome: "message_taken", needs: "callback",
    summary: () => "Pytanie o fryzury ślubne dla pięciu osób i dojazd. Agent nie ma cennika na wyjazdy, więc obiecał kontakt z salonu.",
    say: () => [["c", "Dzień dobry, czy robicie fryzury ślubne z dojazdem? 5 osób, czerwiec"], ["a", "Dzień dobry! Dojazd i wycenę dla grupy ustala właściciel salonu. Czy mogę przekazać mu ten numer?"], ["c", "tak, najlepiej po 16"], ["a", "Przekazane. Ktoś z salonu odezwie się po 16:00."]],
  },
  {
    agent: 1, weight: 1, outcome: "cancelled",
    summary: () => "Wizyta odwołana. Termin wrócił do kalendarza.",
    say: () => [["c", "Muszę odwołać jutrzejszą wizytę, przepraszam"], ["a", "Nic nie szkodzi, wizyta jest odwołana. Czy zaproponować nowy termin?"], ["c", "nie, odezwę się po świętach"], ["a", "Dobrze, do usłyszenia!"]],
  },
  {
    agent: 2, weight: 4, outcome: "booked", visit: 5,
    summary: (v) => `Wymiana opon na zimowe, ${v}. Opony własne.`,
    say: (n, v) => [["a", "Dzień dobry, Auto Rondo, tu asystent AI. W czym mogę pomóc?"], ["c", "Chcę wymienić opony na zimowe."], ["a", `Wolny termin to ${v}. Czy opony są własne, czy z naszego magazynu?`], ["c", "Własne, przywiozę. Termin pasuje."], ["a", "Na jakie nazwisko zapisać?"], ["c", n], ["a", `Zapisane: ${v}, wymiana opon.`]],
  },
  {
    agent: 2, weight: 1, outcome: "incomplete", needs: "missed_booking",
    summary: () => "Pytanie o przegląd przed wyjazdem. Zaproponowane terminy nie pasowały i rozmowa skończyła się bez zapisu. Warto oddzwonić z terminem na sobotę.",
    say: () => [["a", "Dzień dobry, Auto Rondo, tu asystent AI. W czym mogę pomóc?"], ["c", "Potrzebuję przeglądu przed wyjazdem, najlepiej w sobotę."], ["a", "W tę sobotę nie ma już wolnych miejsc. Czy może być piątek rano?"], ["c", "W piątek pracuję. To jeszcze się zastanowię."]],
  },
  {
    agent: 2, weight: 1, outcome: "no_answer", outbound: true,
    summary: () => "Telefon z informacją, że auto jest gotowe do odbioru. Nikt nie odebrał, agent spróbuje ponownie.",
    say: () => [],
  },
  {
    agent: 3, weight: 2, outcome: "callback_requested", needs: "asked", subject: "Oferta na serwis 12 aut firmowych",
    summary: () => "Prośba o ofertę na stały serwis 12 aut firmowych. Agent zebrał listę modeli i przekazał sprawę właścicielowi.",
    say: (n) => [["c", `Dzień dobry,\n\nszukamy warsztatu do stałej obsługi 12 aut firmowych. Czy przygotują Państwo ofertę?\n\n${n}`], ["a", "Dzień dobry,\n\ndziękuję za wiadomość. Przekazuję prośbę właścicielowi, który przygotuje ofertę. Czy mogę prosić o listę modeli i roczniki? Dzięki temu oferta będzie dokładniejsza.\n\nAsystent AI, Auto Rondo"], ["c", "Osiem sztuk Skoda Octavia 2022 i cztery Ford Transit 2021. Zależy nam na odpowiedzi w tym tygodniu."], ["a", "Dziękuję, wszystko przekazane. Właściciel odezwie się z ofertą."]],
  },
  {
    agent: 3, weight: 2, outcome: "answered", subject: "Faktura za naprawę",
    summary: () => "Prośba o ponowne wysłanie faktury. Agent wysłał ją na podany adres.",
    say: (n) => [["c", `Dzień dobry, proszę o ponowne przesłanie faktury za ostatnią naprawę.\n\n${n}`], ["a", "Dzień dobry,\n\nfaktura jest w załączniku.\n\nAsystent AI, Auto Rondo"]],
  },
];

const NAMES = ["Kasia", "Tomek", "Magda", "Piotr", "Ola", "Bartek", "Ewa", "Michał", "Iza", "Łukasz", "Natalia", "Paweł"];

const isSunday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() === 0;

/** The same numbers every time, so the page doesn't change on a restart. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function build(): { agents: Agent[]; conversations: Conversation[] } {
  const agents = [
    agent(1, SALON, "Recepcja, telefon", "voice", "demo-salon-telefon", "Odbiera telefony, umawia i przekłada wizyty."),
    agent(2, SALON, "Recepcja, SMS", "sms", "demo-salon-sms", "Odpisuje na SMS-y, umawia wizyty i wysyła przypomnienia."),
    agent(3, GARAGE, "Warsztat, telefon", "voice", "demo-warsztat-telefon", "Umawia wymianę opon i przeglądy."),
    agent(4, GARAGE, "Biuro, e-mail", "email", "demo-warsztat-email", "Odpowiada na pytania i przekazuje prośby o ofertę."),
  ];
  const rnd = random(20261);
  const deck = SCRIPTS.flatMap((s) => Array<Script>(s.weight).fill(s));
  const now = Date.now();
  const conversations: Conversation[] = [];
  for (let back = 89; back >= 0; back--) {
    const day = addDays(today(), -back);
    const sunday = isSunday(day);
    const n = Math.round((sunday ? 1 : 3) + rnd() * (sunday ? 2 : 5));
    for (let i = 0; i < n; i++) {
      const s = deck[Math.floor(rnd() * deck.length)];
      const a = agents[s.agent];
      const name = NAMES[Math.floor(rnd() * NAMES.length)];
      const start = Date.parse(`${day}T06:30:00Z`) + Math.floor(rnd() * 13 * 60) * 60_000;
      if (start > now) continue;
      const planned = addDays(day, s.visit ?? 1);
      const visitDay = s.visit === undefined && !s.outbound ? null : isSunday(planned) ? addDays(planned, 1) : planned;
      const hour = `${9 + Math.floor(rnd() * 8)}:${rnd() < 0.5 ? "00" : "30"}`;
      const v = visitDay ? `${new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${visitDay}T00:00:00Z`))}, ${hour}` : "";
      const gap = a.channel === "voice" ? 7 + rnd() * 4 : a.channel === "sms" ? 70 + rnd() * 200 : 2400 + rnd() * 5000;
      const messages: Turn[] = s.say(name, v).map(([who, text], k) => ({
        role: who === "a" ? "agent" : "customer",
        text,
        at: a.channel === "voice" ? null : new Date(Math.min(start + k * gap * 1000, now)).toISOString(),
        sec: a.channel === "voice" ? Math.round(k * gap) : null,
      }));
      const id = `00000000-0000-4000-9000-${String(conversations.length + 1).padStart(12, "0")}`;
      const handled = s.needs && back > 2;
      const digits = String(100 + Math.floor(rnd() * 899));
      conversations.push({
        id,
        external_id: id,
        agent_id: a.id,
        business_id: a.business_id,
        channel: a.channel,
        direction: s.outbound ? "outbound" : "inbound",
        started_at: new Date(start).toISOString(),
        duration_seconds: a.channel === "voice" && messages.length ? Math.round(messages.length * gap + 6) : null,
        customer_name: name,
        customer_contact: a.channel === "email" ? `klient${digits}@example.com` : `+48 000 000 ${digits}`,
        subject: s.subject ?? null,
        summary: s.summary(v),
        outcome: s.outcome,
        appointment_date: s.visit === undefined ? null : visitDay,
        appointment_time: s.visit === undefined ? null : hour.padStart(5, "0"),
        needs_reason: s.needs ?? null,
        handled_at: handled ? new Date(start + 7_200_000).toISOString() : null,
        handled_by_name: handled ? "Demo" : "",
        messages,
        message_count: messages.length,
        recording_url: a.channel === "voice" && messages.length ? DEMO_RECORDING : null,
        provider: "other",
      });
    }
  }
  return { agents, conversations };
}

// On globalThis, because the dev server reloads modules on every edit.
const memory = globalThis as typeof globalThis & { __aiDemo?: ReturnType<typeof build> };

export function demoStore(): Store {
  const d = (memory.__aiDemo ??= build());
  const newest = () => [...d.conversations].sort((a, b) => b.started_at.localeCompare(a.started_at));
  return {
    agents: async (b) => d.agents.filter((a) => !b || a.business_id === b),
    async addAgent(a) {
      if (d.agents.some((x) => x.external_id === a.external_id)) return "exists";
      d.agents.push({ ...a, id: crypto.randomUUID(), paused_at: null, created_at: new Date().toISOString() });
      return "ok";
    },
    async pauseAgent(id, paused) {
      const a = d.agents.find((x) => x.id === id);
      if (a) a.paused_at = paused ? new Date().toISOString() : null;
      return Boolean(a);
    },
    async removeAgent(id) {
      d.agents = d.agents.filter((a) => a.id !== id);
      d.conversations = d.conversations.filter((c) => c.agent_id !== id);
      return true;
    },
    async conversations(f) {
      const rows = newest().filter(
        (c) => (!f.businessId || c.business_id === f.businessId) && (!f.agentId || c.agent_id === f.agentId) && (!f.channel || c.channel === f.channel) && (!f.outcome || c.outcome === f.outcome) && (!f.open || isOpen(c)),
      );
      return { rows: rows.slice(f.offset, f.offset + f.limit), total: rows.length };
    },
    stats: async (from, b) => d.conversations.filter((c) => Date.parse(c.started_at) >= Date.parse(from) && (!b || c.business_id === b)),
    lastAt: async (id) => newest().find((c) => c.agent_id === id)?.started_at ?? null,
    openCount: async (b) => d.conversations.filter((c) => isOpen(c) && (!b || c.business_id === b)).length,
    conversation: async (id) => d.conversations.find((c) => c.id === id) ?? null,
    async setHandled(id, by) {
      const c = d.conversations.find((x) => x.id === id);
      if (c) Object.assign(c, { handled_at: by === null ? null : new Date().toISOString(), handled_by_name: by ?? "" });
      return Boolean(c);
    },
    async save({ agentExternalId, ...c }: Incoming) {
      const a = d.agents.find((x) => x.external_id === agentExternalId);
      if (!a) return "unknown_agent";
      const row = { ...c, agent_id: a.id, business_id: a.business_id, channel: a.channel, message_count: c.messages.length };
      const before = d.conversations.find((x) => x.agent_id === a.id && x.external_id === c.external_id);
      if (before) Object.assign(before, row, c.messages.length > before.message_count ? { handled_at: null, handled_by_name: "" } : {});
      else d.conversations.push({ ...row, id: crypto.randomUUID(), handled_at: null, handled_by_name: "" });
      return "ok";
    },
  };
}

/** What a made-up call has for a recording. The webhook only accepts https links, so no real call has it. */
export const DEMO_RECORDING = "demo";

/** Three seconds of a quiet tone, in place of a recording. */
export function demoRecording(): Buffer {
  const rate = 8000;
  const samples = rate * 3;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 330) * 2500), 44 + i * 2);
  return wav;
}
