/**
 * lib/assistant/match.ts
 *
 * Finds the ready answer somebody is asking for. No AI and no request: the
 * words typed are compared with the ways each question can be asked
 * (topics.ts), rare words counting for more than common ones. Words that mean
 * the same here count as the same, and a slip of the finger is forgiven.
 * When nothing is close enough it says so instead of guessing.
 */

export interface Askable {
  id: string;
  question: string;
  /** Other ways to ask it. */
  asks: readonly string[];
}

export interface Match<T extends Askable> {
  /** The answer, or null when nothing is close enough. */
  topic: T | null;
  /** The next closest, best first. Without an answer: what might be meant. */
  near: T[];
}

const SURE = 0.52;
const MAYBE = 0.26;
/** What the small words may add, at most. */
const NUDGE = 0.05;
/** How far small words alone are trusted. */
const SMALL = 0.75;

/** Said without meaning anything for the choice of an answer. */
const FILLER = new Set(
  ("a an the is are am was be been being do does did done i im me my mine we us our you your yours it its this that these those to of in on at for from with and or if then than " +
    "can could would will shall may might must should what whats which who whom whose how when where why there here any some about as by so just please tell give want need like know " +
    "get got have has had not no dont doesnt isnt cant into out up off over really actually exactly also only u ur pls plz dose evalative site website thing things something someone one ones use using make makes let hey hi hello ok okay").split(" "),
);

/** Words that mean the same on this site, under one name. */
const SAME: Record<string, string> = Object.fromEntries(
  Object.entries({
    home: "home house property place apartment condo townhouse realestate",
    cost: "cost price pricing pay paid fee charge expensive cheap expense bill",
    free: "free gratis",
    renovate: "renovate renovation remodel remodeling fix improve improvement rehab refurbish",
    refinance: "refinance refinancing refi",
    rent: "rent rental renting renter tenant landlord lease",
    buy: "buy buying purchase buyer",
    sell: "sell selling sale seller sold",
    worth: "worth value valuation valued valuable",
    accurate: "accurate accuracy precise reliable trust trustworthy correct wrong legit scam",
    ai: "ai gpt chatgpt llm artificial algorithm machine",
    login: "login signin password",
    account: "account signup register registration",
    print: "print pdf export download printable",
    private: "private privacy secure security safe",
    store: "store stored save saved keep kept saving",
    phone: "phone mobile tablet ipad iphone android app",
    cancel: "cancel cancellation refund unsubscribe",
    payment: "payment installment",
    data: "data information info",
    photo: "photo photograph picture image",
    cookie: "cookie cookies",
    email: "email mail",
    website: "website site page",
    contact: "contact support reach call talk speak message",
    compare: "compare comparison versus vs difference different",
    around: "around tour walkthrough walk explore",
    live: "live realtime current uptodate",
    adviser: "advice advise adviser advisor recommend recommendation suggest",
    professional: "professional realtor broker agent agency team investor business company",
    similar: "similar comparable comp comps nearby",
    neighborhood: "neighborhood neighbourhood area flood crime school location",
    monthly: "monthly month",
    mortgage: "mortgage loan",
    kitchen: "kitchen cabinet countertop",
    begin: "begin start started beginning",
    share: "share send",
    device: "device computer laptop browser",
    delete: "delete remove erase clear",
    reset: "reset undo restore",
    human: "human person robot bot real",
    calculate: "calculate calculated calculation math formula formulas compute",
    alert: "alert notify notification monitor remind",
    afford: "afford affordable affordability budget income",
    country: "country countries usa america american canada uk europe states",
    example: "example sample demo",
    question: "question faq",
    legal: "legal license licensed lawyer law",
    lookup: "lookup search find",
    list: "list lists listing listings",
    adjust: "adjust adjustment",
    approve: "approve approved approving approval",
    import: "import importing upload",
    invite: "invite invitation",
    brand: "brand branding logo",
    client: "client customer",
    flight: "flight fly flying drone 3d",
  }).flatMap(([name, words]) => words.split(" ").map((word) => [word, name])),
);

/** Said in several words, and meant as one. */
const PHRASES: readonly [RegExp, string][] = [
  [/\bwat\b/g, "what"],
  [/\bhow much\b/g, "cost"],
  [/\b(sign|log)(ing|ged)? ?in\b/g, "login"],
  [/\bsign(ing|ed)? ?up\b/g, "signup"],
  [/\breal ?time\b/g, "realtime"],
  [/\bup to date\b/g, "uptodate"],
  [/\breal estate\b/g, "realestate"],
  [/\blook(ing|s|ed)? ?up\b/g, "lookup"],
  [/\bphone number\b/g, "contact"],
  [/\bwork(ed|ing|s)? out\b/g, "calculate"],
  [/\bartificial intelligence\b/g, "ai"],
  [/\bcash on cash\b/g, "cashoncash"],
  [/\bloan to value\b/g, "ltv"],
  [/\bbreak ?-?even\b/g, "breakeven"],
];

/** Small letters, no accents, no punctuation, single spaces. */
export function tidy(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f'\u2018\u2019]/g, "")
    .replace(/[^a-z0-9$%]+/g, " ")
    .trim();
}

const bare = (word: string): string => {
  if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
};

const named = (word: string): string => SAME[word] ?? SAME[bare(word)] ?? bare(word);

const allWords = (text: string): string[] =>
  PHRASES.reduce((said, [phrase, word]) => said.replace(phrase, ` ${word} `), tidy(text)).split(" ").filter((word) => word !== "");

/** The words that carry the meaning, each once. */
const wordsOf = (text: string, name: (word: string) => string = named): string[] =>
  Array.from(new Set(allWords(text).filter((word) => !FILLER.has(word)).map(name)));

/** Every word, the small ones too. They settle a tie, and are all there is in "What is this?". */
const soundOf = (text: string): string[] => Array.from(new Set(allWords(text).map(named)));

const likeness = (a: readonly string[], b: readonly string[]): number =>
  a.length && b.length ? a.filter((word) => b.includes(word)).length / Math.sqrt(a.length * b.length) : 0;

/** How many slips lie between two words: a letter missing, extra, wrong or swapped with its neighbour. Stops counting past `most`. */
export function slips(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

const letters = (word: string): string => word.split("").sort().join("");

interface Prepared<T extends Askable> {
  topic: T;
  exact: Set<string>;
  ways: { words: string[]; sound: string[] }[];
}

export interface Finder<T extends Askable> {
  find: (text: string) => Match<T>;
}

export function finderFor<T extends Askable>(topics: readonly T[]): Finder<T> {
  const all: Prepared<T>[] = topics.map((topic) => {
    const said = [topic.question, ...topic.asks];
    return { topic, exact: new Set(said.map(tidy)), ways: said.map((way) => ({ words: wordsOf(way), sound: soundOf(way) })) };
  });
  const uses = new Map<string, number>();
  all.forEach(({ ways }) => new Set(ways.flatMap(({ words }) => words)).forEach((word) => uses.set(word, (uses.get(word) ?? 0) + 1)));
  /** A word few answers share says more. */
  const weight = (word: string): number => Math.log(1 + all.length / (uses.get(word) ?? 0.5));
  const known = Array.from(new Set([...Array.from(uses.keys()), ...Object.keys(SAME)]));

  const mend = (word: string): string => {
    if (uses.has(named(word)) || word.length < 4 || /\d/.test(word)) return named(word);
    const most = word.length < 8 ? 1 : 2;
    let best = word;
    let fewest = most + 1;
    for (const candidate of known) {
      // "Took" is not a slip for "cook": in a short word, the first letter is rarely the wrong one.
      if (candidate.length < 4 || (word.length < 6 && candidate[0] !== word[0])) continue;
      // Among four letters, one wrong is another word more often than a slip ("cook", "cool"): only a swap or a missing one counts.
      if (word.length === 4 && candidate.length === 4 && letters(candidate) !== letters(word)) continue;
      const count = slips(word, candidate, most);
      if (count < fewest) [best, fewest] = [candidate, count];
    }
    return named(best);
  };

  const sum = (words: readonly string[]) => words.reduce((total, word) => total + weight(word), 0);

  const find = (text: string): Match<T> => {
    const typed = tidy(text);
    const same = all.find(({ exact }) => exact.has(typed));
    const words = wordsOf(text, mend);
    const sound = soundOf(text);
    const asked = sum(words);
    const ranked = all
      .map(({ topic, ways }) => {
        const score = Math.max(
          0,
          ...ways.map((way) => {
            if (!words.length || !way.words.length) return words.length === way.words.length ? likeness(sound, way.sound) * SMALL : 0;
            const meant = sum(words.filter((word) => way.words.includes(word))) / Math.sqrt(asked * sum(way.words));
            return meant && meant + NUDGE * likeness(sound, way.sound);
          }),
        );
        return { topic, score: topic === same?.topic ? 2 : score };
      })
      .sort((a, b) => b.score - a.score);
    const [first] = ranked;
    const topic = first && first.score >= SURE ? first.topic : null;
    return { topic, near: ranked.filter((entry) => entry.topic !== topic && entry.score >= MAYBE).slice(0, 3).map((entry) => entry.topic) };
  };
  return { find };
}

const EMOJI = new RegExp("\\p{Extended_Pictographic}|\\ufe0f|\\u200d", "gu");

/** Another language, as far as one can tell from its letters or a few of its most used words. Every answer is in English. */
export function isOtherLanguage(text: string): boolean {
  if (/[^\u0000-\u024f\u2000-\u206f\u20a0-\u20bf]/.test(text.replace(EMOJI, ""))) return true;
  if (/[\u011f\u0131\u015f\u0130\u00bf\u00a1\u00f1\u00df]/i.test(text.replace(/[iI]/g, ""))) return true;
  const common = new Set("que como cuanto cuesta precio casa donde puedo para gracias hola quiero ne nedir nasil kac fiyat fiyati ucretsiz mi mu evimi evim merhaba selam icin var bonjour combien est pour wie viel kostet".split(" "));
  const words = tidy(text).split(" ");
  const hits = words.filter((word) => common.has(word)).length;
  return hits > 0 && hits / words.length >= 0.34;
}
