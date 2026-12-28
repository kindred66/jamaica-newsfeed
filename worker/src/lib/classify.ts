import type { Category } from '../types';

type Rule = { category: Exclude<Category, 'General' | 'Government & Public Programs'>; terms: RegExp };

const w = (terms: string[]) => new RegExp(`\\b(?:${terms.join('|')})\\b`, 'gi');

const RULES: Rule[] = [
  {
    category: 'Weather & Disaster',
    terms: w([
      'hurricanes?', 'tropical (?:storm|depression|wave)', 'storms?', 'flood(?:s|ing|ed)?', 'heavy rains?', 'rainfall',
      'earthquakes?', 'tremors?', 'odpem', 'met(?:eorological)? service', 'weather', 'drought', 'landslides?',
      'disasters?', 'bush ?fires?', 'tsunami', 'heatwave', 'heat advisory', 'evacuat\\w*', 'shelters?', 'storm surge',
    ]),
  },
  {
    category: 'Crime & Courts',
    terms: w([
      'murder(?:s|ed)?', 'shot', 'shootings?', 'gunm[ae]n', 'police', 'jcf', 'cops?', 'arrest(?:s|ed)?', 'charged',
      'courts?', 'judge', 'sentenced', 'trial', 'robbery', 'robbed', 'stabb(?:ed|ing)', 'homicides?', 'crimes?',
      'criminal', 'dpp', 'convicted', 'bail', 'prison', 'inmates?', 'lottery scam\\w*', 'firearms?', 'ammunition',
      'indecom', 'moca', 'extradit\\w*', 'abduct\\w*', 'rape', 'fraud', 'gangs?', 'killed', 'slain', 'manhunt',
    ]),
  },
  {
    category: 'Politics',
    terms: w([
      'pnp', 'jlp', "people'?s national party", 'jamaica labour party', 'prime minister', 'holness', 'golding',
      'opposition', 'elections?', 'by-elections?', 'mps?', 'member of parliament', 'parliament', 'senate',
      'senators?', 'councillors?', 'constituency', 'constituents', 'campaign', 'political', 'politics', 'cabinet',
      'house of representatives', 'party president', 'presidency', 'vote', 'voters', 'polls?',
    ]),
  },
  {
    category: 'Business & Economy',
    terms: w([
      'business(?:es)?', 'economy', 'economic', 'boj', 'bank of jamaica', 'inflation', 'jse', 'stock exchange',
      'stocks?', 'shares', 'investments?', 'investors?', 'gdp', 'tourism', 'tourists?', 'revenue', 'budget',
      'tax(?:es)?', 'gct', 'exchange rate', 'us dollar', 'unemployment', 'compan(?:y|ies)', 'profits?', 'imf',
      'fuel prices?', 'gas prices?', 'bauxite', 'remittances?', 'interest rates?', 'exports?', 'imports?', 'trade',
      'pioj', 'billion', 'million', 'market', 'retail', 'banking', 'banks?',
    ]),
  },
  {
    category: 'Sports',
    terms: w([
      'sports?', 'football', 'reggae boyz', 'reggae girlz', 'cricket', 'west indies', 'windies', 'athletics',
      'track and field', 'olympics?', 'olympic', 'sprint(?:er|ers)?', 'netball', 'sunshine girls', 'issa', 'champs',
      'manning cup', 'dacosta cup', 'premier league', 'jff', 'tournament', 'medals?', 'coach(?:es)?', 'boxing',
      'golf', 'tennis', 'basketball', 'cpl', 'goals?', 'strikers?', 'world cup', 'fifa', 'concacaf', 'test match',
      't20', 'odi', 'jamaica college', 'kingston college', 'racing', 'jockey', 'caymanas park',
    ]),
  },
  {
    category: 'Entertainment',
    terms: w([
      'entertainment', 'dancehall', 'reggae', 'music', 'album', 'single', 'grammy', 'sumfest', 'rebel salute',
      'concert', 'carnival', 'festival', 'artiste', 'artist', 'singer', 'deejay', 'producer', 'actor', 'actress',
      'movie', 'film', 'cinema', 'stage show', 'celebrity', 'pageant', 'miss jamaica', 'miss world',
    ]),
  },
  {
    category: "Regional & Int'l",
    terms: w([
      'caricom', 'trinidad', 'tobago', 'barbados', 'guyana', 'haiti', 'cuba', 'bahamas', 'grenada',
      'st\\.? lucia', 'saint lucia', 'st\\.? vincent', 'antigua', 'barbuda', 'dominica', 'belize',
      'suriname', 'cayman', 'turks and caicos', 'bermuda', 'oecs', 'ccj', 'caribbean', 'regional',
      'united nations', 'white house', 'pentagon', 'state department', 'us visa', 'visa', 'immigration',
      'deportation', 'diaspora', 'canada', 'toronto', 'ottawa', 'united kingdom', 'britain', 'london',
      'europe', 'european union', 'china', 'russia', 'ukraine', 'gaza', 'israel', 'middle east',
      'international', 'global', 'trump', 'biden',
    ]),
  },
];

/** Terms that indicate a public programme, opportunity or official notice. */
const PROGRAMME_TERMS = w([
  'programmes?', 'programs?', 'grants?', 'scholarships?', 'bursar(?:y|ies)', 'stipends?', 'subsid(?:y|ies)',
  'apply', 'applications? (?:open|now open|invited|close|closes|deadline)', 'registration', 'register',
  'deadline', 'public notice', 'official notice', 'notice to the public', 'initiative', 'assistance', 'relief',
  'vouchers?', 'welfare', 'benefits?', 'loans? scheme', 'training opportunit\\w*', 'vacanc(?:y|ies)',
  'nht', 'heart(?:/| )nsta', 'heart trust', 'nsta', 'nis', 'jsif', 'sdf', 'back-to-school',
  'immunization', 'vaccination', 'free (?:training|tuition|clinic|screening)',
]);

/** Terms that indicate a government actor. */
const GOV_ENTITY_TERMS = w([
  'ministry', 'ministries', 'minister', 'government', 'goj', "gov'?t", 'municipal corporation', 'parish council',
  'jis', 'pioj', 'nht', 'heart(?:/| )nsta', 'nis', 'jsif', 'odpem', 'tax administration jamaica', 'taj',
  'national works agency', 'nwa', 'ministry of', 'cabinet', 'public sector', 'agency',
]);

const STRONG_NOTICE = /\b(?:public notice|official notice|notice to the public|applications? (?:now )?open|apply now|call for applications)\b/i;

const LIFESTYLE_HOLIDAY_RE =
  /\b(?:25\s+days\s+of\s+christmas|christmas\s+(?:traditions?|songs?|lyrics|music|shopping|market|cheer|open|eve)|festive\s+season|holiday\s+season|what\s+do\s+jamaicans\s+love\s+most)\b/i;

const SAFETY_ADVISORY_RE =
  /\b(?:fire\s+safety|fire\s+brigade|jfb|unsafe\s+(?:christmas\s+)?toys?|christmas\s+lights?|lithium\s+batter(?:y|ies)|unattended\s+cooking|precautionary\s+tips?|exercise\s+caution|consumer\s+alert|road\s+safety|pedestrians?\s+to\s+exercise\s+caution)\b/i;

const HARD_CRIME_RE =
  /\b(?:murder(?:s|ed)?|shot|shootings?|gunm[ae]n|arrest(?:s|ed)?|charged|convicted|sentenced|trial|robbery|robbed|stabb(?:ed|ing)|homicides?|lottery\s+scam\w*|firearms?|ammunition|indecom|moca|extradit\w*|abduct\w*|rape|slain|manhunt)\b/i;

const ACCIDENT_EMERGENCY_RE =
  /\b(?:crash(?:ed|es|ing)?|collision|collide[ds]?|dies|died|fatal(?:ly)?|fatalit(?:y|ies)|injured|succumbed|motor\s+vehicle\s+accident|pile-?up|overturned)\b/i;

const REAL_PROGRAMME_RE =
  /\b(?:grants?|scholarships?|bursar(?:y|ies)|stipends?|subsid(?:y|ies)|applications?\s+(?:now\s+)?open|apply\s+now|call\s+for\s+applications|public\s+notice|official\s+notice|notice\s+to\s+the\s+public|loans?\s+scheme|training\s+opportunit\w*|vacanc(?:y|ies)|nht|heart(?:\/|\s)nsta|heart\s+trust|nis|jsif|back-to-school|free\s+(?:training|tuition|clinic|screening))\b/i;

const FEED_CATEGORY_HINTS: Array<[RegExp, Rule['category']]> = [
  [/\bsports?\b/i, 'Sports'],
  [/\bpolitic/i, 'Politics'],
  [/\b(business|economy|finance|money)\b/i, 'Business & Economy'],
  [/\b(crime|court|justice|police)\b/i, 'Crime & Courts'],
  [/\b(weather|hurricane|disaster)\b/i, 'Weather & Disaster'],
  [/\bentertainment\b/i, 'Entertainment'],
  [/\b(regional|caribbean|world|international)\b/i, "Regional & Int'l"],
];

function countMatches(re: RegExp, text: string): number {
  re.lastIndex = 0;
  return text.match(re)?.length ?? 0;
}

export interface Classification {
  category: Category;
  isGovProgram: boolean;
  parish: string | null;
}

export function classifyArticle(input: {
  title: string;
  snippet: string | null;
  feedCategories: string[];
  isOfficialGovSource: boolean;
}): Classification {
  const title = input.title;
  const snippet = input.snippet ?? '';
  const body = `${title} ${snippet}`;

  const scores = new Map<Rule['category'], number>();
  for (const rule of RULES) {
    const score = countMatches(rule.terms, title) * 3 + countMatches(rule.terms, snippet);
    if (score > 0) scores.set(rule.category, score);
  }
  for (const feedCat of input.feedCategories) {
    for (const [re, cat] of FEED_CATEGORY_HINTS) {
      if (re.test(feedCat)) scores.set(cat, (scores.get(cat) ?? 0) + 2);
    }
  }

  let best: Category = 'General';
  let bestScore = 0;
  for (const rule of RULES) {
    const s = scores.get(rule.category) ?? 0;
    if (s > bestScore) {
      best = rule.category;
      bestScore = s;
    }
  }
  if (bestScore < 2) best = 'General';

  // PATH (Programme of Advancement Through Health and Education) is matched case-sensitively
  // so the everyday word "path" does not trigger it.
  const mentionsPath = /\bPATH\b/.test(body);
  const hasRealProgramme = mentionsPath || REAL_PROGRAMME_RE.test(body);
  const hasProgramme = mentionsPath || countMatches(PROGRAMME_TERMS, body) > 0;
  const hasGovEntity = mentionsPath || countMatches(GOV_ENTITY_TERMS, body) > 0;
  const isSafetyAdvisory = SAFETY_ADVISORY_RE.test(body);
  const isLifestyleHoliday = LIFESTYLE_HOLIDAY_RE.test(title);

  // Lifestyle/holiday features and general safety tips should not be tagged Crime & Courts
  // on loose matches like "police" or "warnings".
  if (best === 'Crime & Courts' && (isLifestyleHoliday || (isSafetyAdvisory && !HARD_CRIME_RE.test(body)))) {
    best = 'General';
    bestScore = 0;
  }

  // Crashes, fatalities, and emergency incidents should not be misclassified under Business & Economy
  // on loose words like "tour" or "tourism".
  if (best === 'Business & Economy' && ACCIDENT_EMERGENCY_RE.test(body)) {
    best = 'General';
    bestScore = 0;
  }

  // Official gov sources (like JIS) publish general safety tips and community events too;
  // only flag as Gov Program when there is an actual programme/grant/public-notice signal.
  const isGovProgram =
    isSafetyAdvisory && !hasRealProgramme && !STRONG_NOTICE.test(body)
      ? false
      : input.isOfficialGovSource
        ? hasRealProgramme || (hasProgramme && hasGovEntity)
        : STRONG_NOTICE.test(body) || (hasRealProgramme && hasGovEntity);

  let category: Category = best;
  if (isGovProgram && best !== 'Weather & Disaster') {
    // Programmes/notices win over weak topical signals; strong crime/sports stories keep their topic.
    const strongTopic = bestScore >= 6 && (best === 'Crime & Courts' || best === 'Sports');
    if (!strongTopic) category = 'Government & Public Programs';
  }

  return { category, isGovProgram, parish: detectParish(title) ?? detectParish(snippet) };
}

// ---------------------------------------------------------------------------
// Parish detection
// ---------------------------------------------------------------------------
const ST = '(?:st\\.?|saint)\\s+';
const PARISH_PATTERNS: Array<[string, RegExp]> = [
  ['St. Andrew', new RegExp(`\\b${ST}andrew\\b|\\bhalf[- ]way[- ]tree\\b|\\bconstant spring\\b|\\bpapine\\b|\\bstony hill\\b|\\bnew kingston\\b`, 'i')],
  ['St. Thomas', new RegExp(`\\b${ST}thomas\\b|\\bmorant bay\\b|\\byallahs\\b|\\bseaforth\\b`, 'i')],
  ['St. Mary', new RegExp(`\\b${ST}mary\\b|\\bport maria\\b|\\bannotto bay\\b|\\bhighgate\\b|\\boracabessa\\b`, 'i')],
  ['St. Ann', new RegExp(`\\b${ST}ann(?:'s)?\\b|\\bocho rios\\b|\\brunaway bay\\b|\\bbrown'?s town\\b|\\bmammee bay\\b|\\bdiscovery bay\\b`, 'i')],
  ['St. James', new RegExp(`\\b${ST}james\\b|\\bmontego bay\\b|\\bmobay\\b|\\bmo bay\\b`, 'i')],
  ['St. Elizabeth', new RegExp(`\\b${ST}elizabeth\\b|\\bsanta cruz\\b|\\bblack river\\b|\\bjunction\\b`, 'i')],
  ['St. Catherine', new RegExp(`\\b${ST}catherine\\b|\\bportmore\\b|\\bspanish town\\b|\\bold harbour\\b|\\blinstead\\b|\\bbog walk\\b`, 'i')],
  ['Kingston', /\bkingston\b|\bdowntown kingston\b|\btivoli gardens\b|\bdenham town\b|\brockfort\b|\bcorporate area\b/i],
  ['Portland', /\bportland\b|\bport antonio\b|\bbuff bay\b/i],
  ['Trelawny', /\btrelawny\b|\bfalmouth\b|\bduncans\b|\bclark'?s town\b/i],
  ['Hanover', /\bhanover\b|\blucea\b|\bgreen island\b/i],
  ['Westmoreland', /\bwestmoreland\b|\bsavanna-?la-?mar\b|\bsav-?la-?mar\b|\bnegril\b|\bgrange hill\b/i],
  ['Manchester', /\bmanchester(?!\s+(?:city|united|evening|airport|derby|fc|u\d+|women|,\s*(?:england|uk|new hampshire|nh)))\b|\bmandeville\b|\bchristiana\b/i],
  ['Clarendon', /\bclarendon\b|\bmay pen\b|\bchapelton\b|\blionel town\b|\bspaldings\b/i],
];

const FOREIGN_WIRE_RE = /\(\s*(?:AFP|Reuters|AP)\s*\)|\bUnited Kingdom\b|\bManchester,\s*(?:England|UK)\b/i;

/** Returns the parish whose mention appears earliest in the text. */
export function detectParish(text: string | null | undefined): string | null {
  if (!text) return null;
  if (FOREIGN_WIRE_RE.test(text) && !/\bjamaica\b/i.test(text)) return null;
  let found: string | null = null;
  let foundAt = Number.POSITIVE_INFINITY;
  for (const [parish, re] of PARISH_PATTERNS) {
    const m = re.exec(text);
    if (!m) continue;
    // "New Kingston" belongs to St. Andrew; skip plain "Kingston" when that is the match.
    if (parish === 'Kingston' && /new\s+$/i.test(text.slice(Math.max(0, m.index - 4), m.index))) continue;
    if (m.index < foundAt) {
      found = parish;
      foundAt = m.index;
    }
  }
  return found;
}

const LOCAL_ENTERTAINMENT_RE =
  /\b(?:jamaica|jamaican|reggae|dancehall|soca|bashment|sound\s+system|sumfest|rebel\s+salute|sunsplash|jcdc|jcap|miss\s+jamaica|little\s+theatre|carib|palace\s+amusement|vybz|kartel|buju|shaggy|sean\s+paul|spice|beenie\s+man|bounty\s+killer|popcaan|alkaline|koffee|chronixx|protoje|beres\s+hammond|marley|tarrus\s+riley|shenseea|skillibeng|masicka|teejay|valiant|aidonia|dexta\s+daps|yellowman|capleton|sizzla|jah\s+shaka|yard|yaad|876)\b/i;

/** Ensure Entertainment stories are grounded in Jamaica rather than syndicated foreign gossip. */
export function isLocalEntertainment(text: string): boolean {
  return Boolean(detectParish(text)) || LOCAL_ENTERTAINMENT_RE.test(text);
}
