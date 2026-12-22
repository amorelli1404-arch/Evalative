/**
 * lib/advisor/matcher.ts
 *
 * Matches typed text to a question the advisor knows. There is no language
 * model: it looks for known words, reads at most one number, and gives up
 * rather than guess. It gives up when a word is not in its list, when a
 * number has no place in the question, and when more than one question fits.
 */

import { searchCommands } from "../commandSearch";
import { QUESTION_IDS, type AdvisorQuestion, type QuestionId, type QuestionParams } from "./types";

export type MatchResult = { status: "matched"; question: AdvisorQuestion } | { status: "unmatched"; closest: QuestionId[] };

const MAX_CLOSEST = 3;
const MAX_SUGGESTIONS = 5;
const MIN_SUGGESTION_LENGTH = 2;
const MONTHS_PER_YEAR = 12;
const BASIS_POINTS_PER_POINT = 100;

const NUMBER_WORDS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  twelve: "12", fifteen: "15", twenty: "20", thirty: "30", half: "0.5",
};

/** Filler and the topic words the rules below read. A word outside this list means the question is about something else. */
const KNOWN_WORDS = new Set(
  `a about after ahead all am an and any approximately are around as ask at be been before best better by can come could current currently did do does doing done
  each enough even ever exactly few for from get getting give go goes going gone good got had happen happens has have having help hey hi hello how i id if ill im in into is it its ive just kind know
  later left leaves leave let like likely look looking lot make makes making me might mine month monthly months more most much my near nearby need new next now of off on once one or our out over own
  please pretty property properties home homes house houses place condo apartment real really roughly say see should show since so some soon still suppose tell than thank thanks that the their them then there these they thing things think this
  time to today too up us use very wait want was way we were what whats when where whether which while who will with wondering would year years yet you your
  worth worthwhile value values valued valuation valuations estimate estimated appraised price prices priced market housing fetch
  change changes changed changing move moved moves different difference last previous previously latest time
  fall falls fell falling drop drops dropped dropping decline declines declined decrease decreases decreased crash crashes crashed lower lowers down lose loses lost
  rise rises rose rising increase increases increased increasing higher climb climbs climbed jump jumps gain gains gained grow grows grew grown growing went came
  rent rents rental rentals rented renting tenant tenants lease leasing landlord let letting
  sell sells selling sold sale keep keeping hold holding stay buy buys buying bought purchase purchasing another second
  rate rates mortgage interest loan equity owe build built
  comparable comparables comp comps similar listings listing neighbors
  kitchen kitchens renovate renovates renovating renovation renovations remodel remodeling remodels upgrade upgrading redo redoing plan plans project projects improvements pay pays payoff itself recoup return returns
  verdict rating deal flip check checks checking consider
  % percent point points per`.split(/\s+/).filter((word) => word !== ""),
);

const PATTERNS = {
  kitchen: /\bkitchens?\b/,
  renovation: /\b(renovat\w*|remodel\w*|upgrad\w*|redo\w*|projects?|improvements)\b/,
  rent: /\b(rent\w*|tenants?|leas(e|ing)|landlord|letting|let (it|my|this) (home |house |place |property )?out)\b/,
  sell: /\b(sell|sells|selling|sold|sale)\b/,
  keep: /\b(keep|keeping|hold|holding|stay|wait)\b/,
  buy: /\b(buy|buys|buying|bought|purchas\w*)\b/,
  another: /\b(another|second|next (home|house|property|place)|new (home|house|property|place))\b/,
  check: /\b(check\w*|consider|before|know|look)\b/,
  rate: /\b(rates?|interest)\b/,
  worth: /\b(worth|values?|valued|valuations?|estimated?|appraised|prices?|priced|market|fetch)\b/,
  worthIt: /\b(worth (it|doing|while)|worthwhile)\b/,
  fall: /\b(fall|falls|fell|falling|drop\w*|declin\w*|decreas\w*|crash\w*|lower|lowers|lose|loses|lost|(go|goes|going|gone|went|come|came) (back )?down)\b/,
  rise: /\b(rise|rises|rose|rising|increas\w*|higher|climb\w*|jump\w*|gain\w*|grow|grows|grew|grown|growing|(go|goes|going|gone|went) up)\b/,
  change: /\b(chang\w*|moved?|moves|different|difference)\b/,
  past: /\b(has|have|had|did|since|last|previous|previously|was|fell|rose|went|gone|changed|moved|gained|lost)\b/,
  /** Asks what did happen. "have" alone is left out: "how much equity will I have". */
  happened: /\b(has|had|did|since|last|previous|previously|was|were|fell|rose|went|gone|changed|moved|gained|lost)\b/,
  whatIf: /\b(if|suppose|what happens|would|could|were to)\b/,
  future: /\b(will|might|later|would|could|if)\b/,
  now: /\b(now|today)\b/,
  equity: /\b(equity|owe)\b/,
  comparables: /\b(comparables?|comps?|similar|like (mine|my))\b/,
  verdict: /\b(verdict|rating|good deal)\b/,
  pay: /\b(i|we) pay\b/,
  years: /\byears?\b/,
  shouldI: /\bshould (i|we)\b/,
  opensWithDetail: /^(what|how|when|which|where|who)\b/,
} as const;
type Topic = keyof typeof PATTERNS;
type Topics = Record<Topic, boolean>;

type FoundNumber =
  | { kind: "years" | "percent" | "points" | "bare"; value: number; isTarget: boolean }
  | { kind: "unusable" };

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/['\u2018\u2019]/g, "")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/[^a-z0-9.%$]+/g, " ")
    .replace(/\.(?!\d)/g, " ")
    .replace(/\bper cent\b|\bpercent\b/g, "%")
    .replace(/\bpercentage points?\b|\bpts?\b/g, "points")
    .replace(/\b(another|next|new|this|that|second|which) one\b/g, "$1 home")
    .replace(/\b(in|after|within|for) an? (year|decade)\b/g, "$1 1 $2")
    .replace(/\bnext (year|decade)\b/g, "in 1 $1")
    .replace(/\b(1 )?decade\b/g, "10 years")
    .replace(/\bhalf an? point\b/g, "0.5 points")
    .replace(/\b(a )?quarter (of a )?point\b/g, "0.25 points")
    .replace(/\bby an? point\b/g, "by 1 point")
    .replace(/\b[a-z]+\b/g, (word) => NUMBER_WORDS[word] ?? word)
    .replace(/\s+/g, " ")
    .trim();
}

const NUMBER_PATTERN = /(\$\s*)?(\d+(?:\.\d+)?)(?:\s*(%|points?\b|bps\b|basis points?\b|years?\b|yrs?\b|months?\b|k\b|m\b))?/g;
/** "rate goes to 7%" names the rate; "goes up by 7%" would name the change. */
const TARGET_PATTERN = /\b(to|at|was|were|is|hits|reaches) (about |around |roughly )?$/;

function readNumber(match: RegExpMatchArray, text: string, currentYear: number): FoundNumber {
  const value = Number(match[2]);
  const unit = match[3] ?? "";
  if (match[1] || unit === "k" || unit === "m" || !Number.isFinite(value)) return { kind: "unusable" };
  const isTarget = TARGET_PATTERN.test(text.slice(0, match.index));
  if (/^y/.test(unit)) return { kind: "years", value, isTarget };
  if (/^month/.test(unit)) return { kind: "years", value: value / MONTHS_PER_YEAR, isTarget };
  if (unit === "%") return { kind: "percent", value, isTarget };
  if (/^point/.test(unit)) return { kind: "points", value, isTarget: false };
  if (unit !== "") return { kind: "points", value: value / BASIS_POINTS_PER_POINT, isTarget: false };
  const isCalendarYear = Number.isInteger(value) && value >= 2000 && value <= 2100;
  if (!isCalendarYear) return { kind: "bare", value, isTarget };
  return value > currentYear ? { kind: "years", value: value - currentYear, isTarget: false } : { kind: "unusable" };
}

interface ReadText {
  topics: Topics;
  number: FoundNumber | null;
  /** False when there is a word or a number the rules cannot place. */
  isUnderstood: boolean;
}

function readText(text: string, currentYear: number): ReadText {
  const clean = normalise(text);
  const numbers = Array.from(clean.matchAll(NUMBER_PATTERN)).map((match) => readNumber(match, clean, currentYear));
  const words = clean.replace(NUMBER_PATTERN, " ").split(/[^a-z%$]+/).filter((word) => word !== "");
  const topics = Object.fromEntries(Object.entries(PATTERNS).map(([key, pattern]) => [key, pattern.test(clean)])) as Topics;
  const number = numbers[0] ?? null;
  const isUnderstood = numbers.length <= 1 && number?.kind !== "unusable" && words.every((word) => KNOWN_WORDS.has(word));
  return { topics: { ...topics, years: topics.years || number?.kind === "years" }, number, isUnderstood };
}

/** Subjects that each belong to one question, so two of them in one sentence is not an answerable question. */
const SUBJECTS = ["kitchen", "renovation", "rent", "sell", "buy", "rate", "equity", "comparables", "verdict"] as const;
type Subject = (typeof SUBJECTS)[number];

function hasOnly(topics: Topics, ...allowed: Subject[]): boolean {
  return SUBJECTS.every((subject) => !topics[subject] || allowed.includes(subject));
}

const RULES: Record<QuestionId, (t: Topics) => boolean> = {
  value: (t) => t.worth && hasOnly(t) && !t.worthIt && !t.change && !t.fall && !t.rise && !t.past && !t.years && !t.another && !t.keep && !t.shouldI,
  value_change: (t) => t.worth && hasOnly(t) && (t.change || t.fall || t.rise) && t.past && !t.whatIf && !t.years,
  comparables: (t) => t.comparables && hasOnly(t, "comparables", "sell") && !t.fall && !t.rise && !t.years,
  rent: (t) => t.rent && hasOnly(t, "rent") && !t.fall && !t.rise && !t.change && !t.years && !t.keep && !t.pay && !t.shouldI,
  equity: (t) => t.equity && hasOnly(t, "equity") && !(t.happened && !t.whatIf) && !t.fall && (t.years || t.future || t.rise),
  sell_later: (t) => t.sell && hasOnly(t, "sell") && (t.years || t.whatIf) && !t.fall && !t.rise && !t.now && !t.keep && !t.comparables,
  price_change: (t) => t.worth && hasOnly(t, "equity") && t.fall !== t.rise && t.whatIf && !t.years,
  rate_change: (t) => t.rate && hasOnly(t, "rate") && !(t.happened && !t.whatIf) && !(t.fall && t.rise) && !t.years,
  kitchen: (t) => t.kitchen && hasOnly(t, "kitchen", "renovation", "sell") && !t.fall && !t.years,
  renovation_plan: (t) => t.renovation && hasOnly(t, "renovation", "sell") && !t.fall && !t.years,
  sell_or_rent: (t) => t.sell && hasOnly(t, "sell", "rent") && (t.rent || t.keep || (t.shouldI && !t.opensWithDetail)) && !t.fall && !t.rise && !t.years,
  verdict: (t) => t.verdict && hasOnly(t, "verdict", "buy") && !t.years,
  before_buying: (t) => t.buy && hasOnly(t, "buy") && t.check && !t.years && !t.fall && !t.rise,
};

/** The question's number, or null when what was typed does not fit the question. */
function paramsFor(id: QuestionId, { topics, number }: ReadText): QuestionParams | null {
  if (id === "sell_later" || id === "equity") {
    if (number === null) return {};
    return number.kind === "years" || number.kind === "bare" ? { years: number.value } : null;
  }
  if (id === "price_change") {
    if (number === null) return topics.fall ? {} : null;
    if (number.kind === "points" || number.kind === "years" || number.kind === "unusable" || number.isTarget) return null;
    return { percent: topics.fall ? -number.value : number.value };
  }
  if (id === "rate_change") {
    if (number === null) return topics.rise ? {} : null;
    if (number.kind === "years" || number.kind === "unusable") return null;
    if (number.isTarget) return { targetRate: number.value };
    if (topics.fall === topics.rise) return null;
    return { points: topics.fall ? -number.value : number.value };
  }
  return number === null ? {} : null;
}

const HINTS: Record<QuestionId, readonly Topic[]> = {
  value: ["worth", "now"],
  value_change: ["worth", "change", "past"],
  comparables: ["comparables"],
  rent: ["rent"],
  equity: ["equity", "years"],
  sell_later: ["sell", "years"],
  price_change: ["worth", "fall"],
  rate_change: ["rate"],
  kitchen: ["kitchen", "renovation"],
  renovation_plan: ["renovation"],
  sell_or_rent: ["sell", "rent", "keep"],
  verdict: ["verdict"],
  before_buying: ["buy", "another"],
};
/** A subject says more than a word such as "worth" that several questions share. */
const SUBJECT_WEIGHT = 2;
const weightOf = (topic: Topic): number => ((SUBJECTS as readonly Topic[]).includes(topic) ? SUBJECT_WEIGHT : 1);
const FALLBACK: readonly QuestionId[] = ["value", "rent", "sell_later"];

function closestQuestions(topics: Topics): QuestionId[] {
  const ranked = QUESTION_IDS.map((id, index) => ({ id, index, hits: HINTS[id].filter((topic) => topics[topic]).reduce((sum, topic) => sum + weightOf(topic), 0) }))
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.index - b.index);
  return ranked.length > 0 ? ranked.slice(0, MAX_CLOSEST).map((entry) => entry.id) : [...FALLBACK];
}

export function matchQuestion(text: string, currentYear: number): MatchResult {
  const read = readText(text, currentYear);
  const fitting = read.isUnderstood ? QUESTION_IDS.filter((id) => RULES[id](read.topics)) : [];
  const params = fitting.length === 1 ? paramsFor(fitting[0], read) : null;
  if (params === null) return { status: "unmatched", closest: closestQuestions(read.topics) };
  return { status: "matched", question: { id: fitting[0], params } };
}

/** What to offer while the user types: the question the text already matches, then those containing its words. */
export function suggestQuestions(text: string, titleOf: (question: AdvisorQuestion) => string, currentYear: number): AdvisorQuestion[] {
  if (text.trim().length < MIN_SUGGESTION_LENGTH) return [];
  const result = matchQuestion(text, currentYear);
  const matched = result.status === "matched" ? [result.question] : [];
  const found = searchCommands(QUESTION_IDS.map((id) => ({ id, label: titleOf({ id, params: {} }) })), text).map(({ id }): AdvisorQuestion => ({ id, params: {} }));
  return [...matched, ...found.filter(({ id }) => id !== matched[0]?.id)].slice(0, MAX_SUGGESTIONS);
}
