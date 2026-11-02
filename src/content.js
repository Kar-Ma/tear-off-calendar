// Development content pack and the schedule that maps a date to content.
//
// Every entry has a stable id. A date resolves to an entry by:
//   1. an explicit SCHEDULE override for that language and date, if present;
//   2. otherwise rotation by the continuous day serial (daySerial), which does not
//      restart on 1 January, so 31 December and 1 January never share a sheet.
//
// "Yesterday's answer" is always computed from the entry scheduled for the previous
// date, so an edited pack cannot pair a riddle with the wrong answer.
//
// This is sample copy for development. See docs/CONTENT.md for the editorial schema
// the annual pack should follow.
import { addDays, daySerial } from './dates.js';

// English lines are original adaptations, not quotations of a published translation.
// Tamil text checked against Project Madurai (docs/SOURCES.md).
export const KURALS = [
  {
    id: 'kural-391',
    number: 391,
    ta: ['கற்க கசடறக் கற்பவை கற்றபின்', 'நிற்க அதற்குத் தக.'],
    en: ['Learn thoroughly what is worth learning;', 'then live by what you have learned.'],
  },
  {
    id: 'kural-423',
    number: 423,
    ta: ['எப்பொருள் யார்யார்வாய்க் கேட்பினும் அப்பொருள்', 'மெய்ப்பொருள் காண்ப தறிவு.'],
    en: ['Whatever you hear, whoever says it,', 'wisdom seeks the truth within it.'],
  },
];

const ENTRIES = {
  en: [
    {
      id: 'en-towel',
      riddle: 'What gets wetter as it dries?',
      answer: 'A towel. It takes up water while drying something else.',
      pleasure: 'The first sip before anyone needs anything.',
    },
    {
      id: 'en-piano',
      riddle: 'What has many keys but opens no locks?',
      answer: 'A piano. Its keys make notes rather than open doors.',
      pleasure: 'Finding a patch of sunshine on the floor.',
    },
    {
      id: 'en-bottle',
      riddle: 'What has a neck but no head?',
      answer: 'A bottle. Its narrow upper part is called a neck.',
      pleasure: 'A pencil sharpened just the way you like it.',
    },
    {
      id: 'en-name',
      riddle: 'What belongs to you, but other people use more?',
      answer: 'Your name. Other people say it to address you.',
      pleasure: 'Hearing a familiar voice after a long time.',
    },
    {
      id: 'en-clock',
      riddle: 'What has hands but cannot clap?',
      answer: 'A clock. Its hands point to the time.',
      pleasure: 'Laughing before you have finished telling the joke.',
    },
    {
      id: 'en-stamp',
      riddle: 'What can travel around the world while staying in a corner?',
      answer: 'A postage stamp, in the corner of an envelope.',
      pleasure: 'A well-used mug that feels right in your hand.',
    },
    {
      id: 'en-needle',
      riddle: 'What has an eye but cannot see?',
      answer: 'A needle. Its eye is the hole the thread passes through.',
      pleasure: 'The smell of rain through an open window.',
    },
  ],
  ta: [
    {
      id: 'ta-towel',
      riddle: 'பிறரை உலர்த்தும்போது தானே ஈரமாகுவது எது?',
      answer: 'துண்டு. நீரை உறிஞ்சி மற்றவற்றை உலர்த்துகிறது.',
      pleasure: 'முதல் தேநீர் மிடறு.',
    },
    {
      id: 'ta-clock',
      riddle: 'கைகள் உண்டு; கைதட்ட முடியாது. அது என்ன?',
      answer: 'கடிகாரம். அதன் முட்கள் நேரத்தைக் காட்டுகின்றன.',
      pleasure: 'ஜன்னல் வழியாக வரும் காற்று.',
    },
  ],
};

const PAIRS = {
  en: [
    ['Spontaneity', 'Rushing'],
    ['Small beginnings', 'Overthinking'],
    ['A change of plan', 'Keeping score'],
    ['Curiosity', 'Jumping to conclusions'],
    ['Your odd little ideas', 'Perfect timing'],
    ['A second attempt', 'Unnecessary apologies'],
    ['Doing it your way', 'Comparing yourself'],
  ],
  ta: [
    ['புதிய முயற்சிகள்', 'அவசரம்'],
    ['சிறிய தொடக்கங்கள்', 'அளவுக்கு மீறிய யோசனை'],
  ],
};

const FORECASTS = {
  en: [
    'A brilliant idea may arrive just after you close the notebook.',
    'A missing object will reappear somewhere you already looked. Twice.',
    'Your timing will be excellent. The lift may disagree.',
    'Expect a small victory. Finding your glasses on your own head counts.',
    'A simple task may develop a subplot. You are still the main character.',
    'Your next great idea may arrive disguised as a very silly one.',
    'The universe has no appointments today. Feel free to improvise.',
  ],
  ta: [
    'தேடிய பொருள் ஏற்கெனவே பார்த்த இடத்திலேயே கிடைக்கலாம்!',
    'ஒரு சின்ன வேலை பெரிய கதையாகலாம். கதாநாயகன் நீங்கள்தான்!',
  ],
};

// Explicit date -> entry id overrides, e.g. { en: { '2027-01-01': 'en-new-year' } }.
// Empty in the development pack.
export const SCHEDULE = { en: {}, ta: {} };

export const LABELS = {
  en: {
    riddle: 'TODAY’S RIDDLE',
    pleasure: 'SMALL PLEASURES',
    kural: 'THIRUKKURAL',
    kuralOfDay: 'THIRUKKURAL OF THE DAY',
    adaptation: 'English adaptation',
    answer: 'YESTERDAY’S ANSWER',
    embrace: 'EMBRACE',
    avoid: 'AVOID',
    prediction: 'TODAY’S PREDICTION',
    day: 'DAY',
    left: 'DAYS LEFT',
  },
  ta: {
    riddle: 'இன்றைய விடுகதை',
    pleasure: 'சின்னச் சின்ன மகிழ்ச்சிகள்',
    kural: 'திருக்குறள்',
    kuralOfDay: 'இன்றைய திருக்குறள்',
    adaptation: '',
    answer: 'நேற்றைய விடை',
    embrace: 'வரவேற்போம்',
    avoid: 'தவிர்ப்போம்',
    prediction: 'இன்றைய கணிப்பு',
    day: 'நாள்',
    left: 'நாட்கள் மீதம்',
  },
};

export const PACK_SIZE = {
  en: ENTRIES.en.length,
  ta: ENTRIES.ta.length,
  kurals: KURALS.length,
};

const rotate = (list, k) => list[((daySerial(k) % list.length) + list.length) % list.length];

export function entryFor(k, lang = 'en') {
  const id = SCHEDULE[lang]?.[k];
  return (id && ENTRIES[lang].find(e => e.id === id)) || rotate(ENTRIES[lang], k);
}

export function contentFor(k, lang = 'en') {
  const entry = entryFor(k, lang);
  const [embrace, avoid] = rotate(PAIRS[lang], k);
  return {
    id: entry.id,
    riddle: entry.riddle,
    answer: entry.answer,
    pleasure: entry.pleasure,
    previousAnswer: entryFor(addDays(k, -1), lang).answer,
    embrace,
    avoid,
    forecast: rotate(FORECASTS[lang], k),
    kural: rotate(KURALS, k),
  };
}
