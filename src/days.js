// The sheet's bottom line: something fun about the day (owner, 2 Nov 2026; it replaced
// "Small pleasures").
//
// For a date it picks, in order:
//   1. a well-known observance on that day (UN international days, a few national days in
//      India, and widely known fun days such as Pi Day);
//   2. a fact about the date itself (Friday the 13th, the 100th day, the year's midpoint,
//      leap day, the first and last day of the year);
//   3. otherwise a short "did you know" fact, rotated by the continuous day serial so
//      consecutive days differ.
// Everything here should be true and checkable; docs/CONTENT.md lists the sources and
// what still needs editorial review. Tamil copy awaits fluent review.
import { parseDay, ordinal, daysInYear, daySerial } from './dates.js';

// Month-day -> name. Fixed-date observances only (no "second Sunday of ..." days).
const OBSERVANCES = {
  en: {
    '01-04': 'World Braille Day',
    '01-24': 'International Day of Education',
    '01-26': 'Republic Day in India',
    '02-11': 'International Day of Women and Girls in Science',
    '02-13': 'World Radio Day',
    '02-21': 'International Mother Language Day',
    '03-03': 'World Wildlife Day',
    '03-08': 'International Women’s Day',
    '03-14': 'Pi Day (3.14)',
    '03-20': 'International Day of Happiness',
    '03-21': 'World Poetry Day',
    '03-22': 'World Water Day',
    '04-02': 'International Children’s Book Day',
    '04-07': 'World Health Day',
    '04-22': 'Earth Day',
    '04-23': 'World Book Day',
    '04-30': 'International Jazz Day',
    '05-04': 'Star Wars Day (“May the Fourth be with you”)',
    '05-20': 'World Bee Day',
    '06-05': 'World Environment Day',
    '06-08': 'World Oceans Day',
    '06-21': 'International Day of Yoga and World Music Day',
    '07-17': 'World Emoji Day',
    '07-30': 'International Day of Friendship',
    '08-12': 'International Youth Day',
    '08-15': 'Independence Day in India',
    '08-19': 'World Photography Day',
    '09-05': 'Teachers’ Day in India',
    '09-08': 'International Literacy Day',
    '09-19': 'International Talk Like a Pirate Day',
    '09-21': 'International Day of Peace',
    '09-27': 'World Tourism Day',
    '10-01': 'International Coffee Day',
    '10-02': 'Gandhi Jayanti and the International Day of Non-Violence',
    '10-05': 'World Teachers’ Day',
    '10-16': 'World Food Day',
    '11-13': 'World Kindness Day',
    '11-14': 'Children’s Day in India',
    '11-21': 'World Television Day',
    '12-05': 'International Volunteer Day',
    '12-11': 'International Mountain Day',
  },
  ta: {
    '01-26': 'குடியரசு தினம்',
    '02-21': 'அனைத்துலகத் தாய்மொழி நாள்',
    '03-08': 'அனைத்துலக மகளிர் தினம்',
    '03-21': 'உலகக் கவிதை நாள்',
    '04-22': 'புவி நாள்',
    '04-23': 'உலகப் புத்தக நாள்',
    '06-05': 'உலகச் சுற்றுச்சூழல் நாள்',
    '06-21': 'அனைத்துலக யோகா நாள்',
    '08-15': 'சுதந்திர தினம்',
    '09-05': 'ஆசிரியர் தினம்',
    '10-02': 'காந்தி ஜெயந்தி',
    '11-14': 'குழந்தைகள் தினம்',
  },
};

// A few true, light facts. Rotated by day serial on days with nothing else.
const FACTS = {
  en: [
    'An octopus has three hearts.',
    'Botanically, bananas are berries and strawberries are not.',
    'A day on Venus is longer than its year.',
    'Sharks are older than trees.',
    'A group of flamingos is called a flamboyance.',
    'Butterflies taste with their feet.',
    'Wombat droppings are cube-shaped.',
    'Sea otters often hold paws while they sleep.',
    'There are more trees on Earth than stars in the Milky Way.',
    'Honey found in ancient Egyptian tombs was still edible.',
    'The Eiffel Tower grows a few centimetres taller in summer heat.',
    'A bolt of lightning is about five times hotter than the surface of the Sun.',
    'Koalas have fingerprints remarkably like ours.',
    'The shortest war on record lasted under an hour.',
  ],
  ta: [
    'ஆக்டோபஸுக்கு மூன்று இதயங்கள் உண்டு.',
    'பட்டாம்பூச்சிகள் கால்களால் சுவை அறிகின்றன.',
    'பூமியில் உள்ள மரங்கள், பால்வெளியில் உள்ள நட்சத்திரங்களை விட அதிகம்.',
    'சுறாக்கள் மரங்களை விடப் பழமையானவை.',
  ],
};

const LABEL = {
  en: { today: 'TODAY IS', date: 'TODAY', fact: 'DID YOU KNOW' },
  ta: { today: 'இன்று', date: 'இன்று', fact: 'தெரியுமா?' },
};

function dateFact(k, lang) {
  const d = parseDay(k);
  const n = ordinal(k);
  const len = daysInYear(k);
  const en = lang === 'en';
  if (n === 1) return en ? 'The first day of the year.' : 'ஆண்டின் முதல் நாள்.';
  if (n === len) return en ? 'The last day of the year.' : 'ஆண்டின் கடைசி நாள்.';
  if (d.getMonth() === 1 && d.getDate() === 29)
    return en
      ? 'Leap day: it comes round in most years divisible by four.'
      : 'பெரும்பாலும் நான்கு ஆண்டுக்கு ஒருமுறை வரும் நாள்.';
  if (d.getDay() === 5 && d.getDate() === 13) return en ? 'Friday the 13th.' : null;
  if (n === 100) return en ? 'The 100th day of the year.' : 'ஆண்டின் நூறாவது நாள்.';
  if (n === 256 && en) return 'Day 256 of the year: Programmers’ Day.';
  if (n === Math.ceil(len / 2) && en)
    return `The middle of the year: ${n - 1} days behind, ${len - n} ahead.`;
  return null;
}

// { label, text } for the sheet of date k in a language.
export function dayNote(k, lang) {
  const l = LABEL[lang];
  const md = k.slice(5);
  const obs = OBSERVANCES[lang][md];
  if (obs) return { id: `obs-${md}`, label: l.today, text: obs };
  const fact = dateFact(k, lang);
  if (fact) return { id: `date-${md}`, label: l.date, text: fact };
  const list = FACTS[lang];
  const i = ((daySerial(k) % list.length) + list.length) % list.length;
  return { id: `fact-${lang}-${i}`, label: l.fact, text: list[i] };
}
