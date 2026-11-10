// Every content pack that ships in the app (src/packs.js describes the format). The
// drafting tool adds new packs here; tests/packs.test.mjs fails if a file in packs/ is
// missing from this list.
import thirukkuralEn from './packs/thirukkural.en.json' with { type: 'json' };
import thirukkuralTa from './packs/thirukkural.ta.json' with { type: 'json' };
import riddlesEn from './packs/riddles.en.json' with { type: 'json' };
import riddlesTa from './packs/riddles.ta.json' with { type: 'json' };
import whimsicalEn from './packs/whimsical.en.json' with { type: 'json' };
import whimsicalTa from './packs/whimsical.ta.json' with { type: 'json' };
import embraceAvoidEn from './packs/embrace-avoid.en.json' with { type: 'json' };
import embraceAvoidTa from './packs/embrace-avoid.ta.json' with { type: 'json' };
import taoTeChingEn from './packs/tao-te-ching.en.json' with { type: 'json' };
import stoicsEn from './packs/stoics.en.json' with { type: 'json' };

export const PACKS = [
  thirukkuralEn,
  thirukkuralTa,
  riddlesEn,
  riddlesTa,
  whimsicalEn,
  whimsicalTa,
  embraceAvoidEn,
  embraceAvoidTa,
  taoTeChingEn,
  stoicsEn,
];
