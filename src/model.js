export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseDay(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export function addDays(k, n) {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export function daysBetween(a, b) {
  const serial = k => {
    const d = parseDay(k);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  return Math.round((serial(b) - serial(a)) / 86400000);
}
export function ordinal(k) {
  const d = parseDay(k);
  return daysBetween(`${d.getFullYear()}-01-01`, k) + 1;
}
export function canTear(k, today, practice = false) {
  return practice || daysBetween(k, today) >= 0;
}
export function readState(raw, today) {
  try {
    const s = JSON.parse(raw);
    if (!s || s.version !== 1) throw Error();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.day) || dateKey(parseDay(s.day)) !== s.day) throw Error();
    return {
      ...s,
      day: s.day > addDays(today, 1) ? today : s.day,
      language: ['en', 'ta'].includes(s.language) ? s.language : 'en',
      saved: Array.isArray(s.saved)
        ? s.saved.filter(x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)).slice(-100)
        : [],
    };
  } catch {
    return {
      version: 1,
      day: today,
      language: 'en',
      board: true,
      sound: false,
      lower: 'forecast',
      saved: [],
    };
  }
}
export const kurals = [
  {
    number: 391,
    ta: ['கற்க கசடறக் கற்பவை கற்றபின்', 'நிற்க அதற்குத் தக.'],
    en: ['Learn thoroughly what is worth learning;', 'then live by what you have learned.'],
  },
  {
    number: 423,
    ta: ['எப்பொருள் யார்யார்வாய்க் கேட்பினும் அப்பொருள்', 'மெய்ப்பொருள் காண்ப தறிவு.'],
    en: ['Whatever you hear, whoever says it,', 'wisdom seeks the truth within it.'],
  },
];
// English is an original adaptation, not a quotation of a published translation.
export const copy = {
  en: {
    month: 'NOVEMBER',
    discovery: 'A LITTLE DISCOVERY',
    riddle: 'TODAY’S RIDDLE',
    word: 'A WORD TO KEEP',
    forecast: 'TODAY’S FORECAST',
    tip: 'A SMALL INVITATION',
    pleasure: 'SMALL PLEASURES',
    answer: 'THE ANSWER',
    more: 'A LITTLE MORE',
    kural: 'THIRUKKURAL',
    adapt: 'English adaptation',
    back: 'Answer on the reverse',
    day: 'DAY',
    left: 'DAYS LEFT',
    original: 'Original sample content',
    edition: 'A DAILY RITUAL',
    focus: 'Focus',
    tea: 'Tea breaks',
    surprise: 'Surprises',
  },
  ta: {
    discovery: 'ஒரு சிறு தகவல்',
    riddle: 'இன்றைய விடுகதை',
    word: 'ஒரு சொல்',
    forecast: 'இன்றைய கணிப்பு',
    tip: 'ஒரு சிறு அழைப்பு',
    pleasure: 'சின்னச் சின்ன மகிழ்ச்சிகள்',
    answer: 'விடை',
    more: 'மேலும் அறிய',
    kural: 'திருக்குறள்',
    adapt: '',
    back: 'விடை மறுபக்கத்தில்',
    day: 'நாள்',
    left: 'நாட்கள் மீதம்',
    original: 'மாதிரி உள்ளடக்கம்',
    edition: 'தினமும் ஒரு பக்கம்',
    focus: 'கவனம்',
    tea: 'தேநீர் இடைவேளை',
    surprise: 'ஆச்சரியம்',
  },
};
const EN = [
  [
    'A word with a history',
    'The word “alphabet” comes from alpha and beta, the first two letters of the Greek alphabet. A whole world of words begins with just two names.',
    'What gets wetter as it dries?',
    'A towel. It takes up water while drying something else.',
    'Serendipity',
    'A happy discovery you weren’t looking for.',
    'The first sip before anyone needs anything.',
    'Ask someone about a word they love.',
    'https://www.etymonline.com/word/alphabet',
  ],
  [
    'A question of perspective',
    'Try writing your name with your other hand. An ordinary movement suddenly needs your full attention. Familiar things can still surprise us.',
    'What has many keys but opens no locks?',
    'A piano. Its keys make notes rather than open doors.',
    'Amble',
    'To walk at an easy, unhurried pace.',
    'Finding a patch of sunshine on the floor.',
    'Take a different route to the kettle.',
    null,
  ],
  [
    'An ordinary little experiment',
    'Draw a circle slowly, then draw one quickly. Which one do you like more? Keep both. There is no correct answer to this experiment.',
    'What has a neck but no head?',
    'A bottle. Its narrow upper part is called a neck.',
    'Dwell',
    'To stay, or to linger over a thought.',
    'A pencil sharpened just the way you like it.',
    'Draw something without lifting your pen.',
    null,
  ],
  [
    'A tiny time capsule',
    'Write down three sounds you can hear right now. Put the list away. A place can leave a memory without a photograph.',
    'What belongs to you, but other people use more?',
    'Your name. Other people say it to address you.',
    'Memento',
    'Something kept to remember a person or moment.',
    'Hearing a familiar voice after a long time.',
    'Write down a small thing worth remembering.',
    null,
  ],
  [
    'A little joke',
    'I bought a book about anti-gravity. I couldn’t put it down. Some jokes deserve a second chance; this one may need a third.',
    'What has hands but cannot clap?',
    'A clock. Its hands point to the time.',
    'Whimsy',
    'Playful or fanciful imagination.',
    'Laughing before you have finished telling the joke.',
    'Tell someone a wonderfully bad joke.',
    null,
  ],
  [
    'Look a little closer',
    'Pick an everyday object. Imagine explaining it to someone who has never seen one. What would you say first?',
    'What can travel around the world while staying in a corner?',
    'A postage stamp, in the corner of an envelope.',
    'Patina',
    'A surface changed by time and use.',
    'A well-used mug that feels right in your hand.',
    'Look closely at an object you use every day.',
    null,
  ],
  [
    'A small collection',
    'Collect three colours from your day: the shade of your breakfast, a doorway, the evening sky. Give your collection a name.',
    'What has an eye but cannot see?',
    'A needle. Its eye is the hole the thread passes through.',
    'Reverie',
    'A pleasant daydream.',
    'The smell of rain through an open window.',
    'Make a three-colour portrait of your day.',
    null,
  ],
];
const TA = [
  [
    'ஒரு சிறு முயற்சி',
    'உங்கள் பெயரை மற்றொரு கையால் எழுதிப் பாருங்கள். பழக்கமான ஒரு செயலும் புதிதாகத் தோன்றும். எழுத்து அழகாக இருக்க வேண்டியதில்லை.',
    'பிறரை உலர்த்தும்போது தானே ஈரமாகுவது எது?',
    'துண்டு. நீரை உறிஞ்சி மற்றவற்றை உலர்த்துகிறது.',
    'சாரல்',
    'மெல்லிய துளிகளாகப் பெய்யும் மழை.',
    'முதல் தேநீர் மிடறு.',
    'உங்களுக்குப் பிடித்த சொல்லை நினைத்துப் பாருங்கள்.',
    null,
  ],
  [
    'சுற்றிலும் கவனியுங்கள்',
    'இப்போது கேட்கும் மூன்று ஒலிகளை எழுதுங்கள். ஒரு புகைப்படம் இல்லாமலும் இந்த நிமிடத்தை நினைவில் வைத்துக்கொள்ளலாம்.',
    'கைகள் உண்டு; கைதட்ட முடியாது. அது என்ன?',
    'கடிகாரம். அதன் முட்கள் நேரத்தைக் காட்டுகின்றன.',
    'தென்றல்',
    'மென்மையாக வீசும் காற்று.',
    'ஜன்னல் வழியாக வரும் காற்று.',
    'ஒரு சிறிய நினைவை எழுதுங்கள்.',
    null,
  ],
];
export function contentFor(k, lang = 'en') {
  const n = ordinal(k) - 1;
  const r = (lang === 'ta' ? TA : EN)[n % (lang === 'ta' ? TA.length : EN.length)];
  return {
    title: r[0],
    discovery: r[1],
    riddle: r[2],
    answer: r[3],
    word: r[4],
    definition: r[5],
    pleasure: r[6],
    tip: r[7],
    source: r[8],
    kural: kurals[n % kurals.length],
  };
}
const EN_PAIRS = [
  ['Spontaneity', 'Rushing'],
  ['Small beginnings', 'Overthinking'],
  ['A change of plan', 'Keeping score'],
  ['Curiosity', 'Jumping to conclusions'],
  ['Your odd little ideas', 'Perfect timing'],
  ['A second attempt', 'Unnecessary apologies'],
  ['Doing it your way', 'Comparing yourself'],
];
const TA_PAIRS = [
  ['புதிய முயற்சிகள்', 'அவசரம்'],
  ['சிறிய தொடக்கங்கள்', 'அளவுக்கு மீறிய யோசனை'],
];
const EN_FORECASTS = [
  'A brilliant idea may arrive just after you close the notebook.',
  'A missing object will reappear somewhere you already looked. Twice.',
  'Your timing will be excellent. The lift may disagree.',
  'Expect a small victory. Finding your glasses on your own head counts.',
  'A simple task may develop a subplot. You are still the main character.',
  'Your next great idea may arrive disguised as a very silly one.',
  'The universe has no appointments today. Feel free to improvise.',
];
const TA_FORECASTS = [
  'தேடிய பொருள் ஏற்கெனவே பார்த்த இடத்திலேயே கிடைக்கலாம்!',
  'ஒரு சின்ன வேலை பெரிய கதையாகலாம். கதாநாயகன் நீங்கள்தான்!',
];
export function extrasFor(k, lang = 'en') {
  const n = ordinal(k) - 1,
    p = lang === 'ta' ? TA_PAIRS : EN_PAIRS,
    f = lang === 'ta' ? TA_FORECASTS : EN_FORECASTS;
  return {
    embrace: p[n % p.length][0],
    avoid: p[n % p.length][1],
    forecast: f[n % f.length],
    previousAnswer: contentFor(addDays(k, -1), lang).answer,
    previousDate: addDays(k, -1),
  };
}
export const template = {
  width: 1200,
  height: 850,
  date: [26, 32, 1148, 270],
  band: [26, 310, 1148, 88],
  discovery: [26, 400, 725, 266],
  riddle: [751, 400, 423, 160],
  answer: [751, 560, 423, 106],
  word: [26, 668, 500, 122],
  lower: [526, 668, 648, 122],
  footer: [26, 792, 1148, 42],
};
