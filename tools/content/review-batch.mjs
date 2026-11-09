// Moves draft batches between a content pack and the phone-friendly review page (a claude.ai
// artifact whose database holds `items` and the owner's `decisions`). Claude runs this; the
// owner only taps Keep, Tweak or Drop. See docs/CONTENT.md, "Drafting in a Claude session".
//
//   Export the drafts as one JSON file per item, ready for Claude's ArtifactData batch write:
//     node tools/content/review-batch.mjs export riddles.en --batch 1 --out <dir> [--fit fit.json]
//
//   Apply the decisions Claude read back from the page (a folder of <id>.json files, as
//   ArtifactData's `out_dir` writes them):
//     node tools/content/review-batch.mjs apply riddles.en --decisions <dir>
//
// Keep -> approved. Drop -> rejected (kept in the file so the same idea isn't drafted again).
// Tweak -> stays a draft with `reviewNote`, for Claude to reword and send back in a later batch.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { validatePack } from '../../content/validate.js';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    batch: { type: 'string' },
    out: { type: 'string' },
    fit: { type: 'string' },
    decisions: { type: 'string' },
  },
});
const [command, packId] = positionals;
const file = path.join('content/packs', `${packId}.json`);
if (!['export', 'apply'].includes(command) || !fs.existsSync(file)) {
  console.error('usage: review-batch.mjs export|apply <family>.<lang> [...]');
  process.exit(1);
}
const pack = JSON.parse(fs.readFileSync(file, 'utf8'));
// Item ids are unique within a pack; the page's doc ids also carry the pack id.
const docId = item => `${pack.id}~${item.id}`;

if (command === 'export') {
  const batchNo = Number(opt.batch) || 1;
  const fit = opt.fit ? JSON.parse(fs.readFileSync(opt.fit, 'utf8')) : {};
  const drafts = pack.items.filter(i => i.status === 'draft');
  fs.mkdirSync(opt.out, { recursive: true });
  const writes = drafts.map((item, order) => {
    const { id, status, reviewNote, ...fields } = item;
    const doc = {
      pack: pack.id,
      packTitle: `${pack.title} (${pack.lang})`,
      slot: pack.slot,
      batch: `${pack.id}#${String(batchNo).padStart(3, '0')}`,
      batchNo,
      order,
      fit: fit[id]?.fit || 'fits',
      ...(fit[id]?.detail ? { fitDetail: fit[id].detail } : {}),
      ...fields,
    };
    const out = path.join(opt.out, `${docId(item)}.json`);
    fs.writeFileSync(out, JSON.stringify(doc, null, 2));
    return { op: 'set', collection: 'items', doc_id: docId(item), file_path: path.resolve(out) };
  });
  fs.writeFileSync(path.join(opt.out, 'writes.json'), JSON.stringify(writes, null, 2));
  console.log(
    `${writes.length} drafts exported to ${opt.out} (writes.json lists the batch writes).`,
  );
}

if (command === 'apply') {
  const counts = { keep: 0, drop: 0, fix: 0, missing: 0 };
  const byDoc = new Map(pack.items.map(i => [docId(i), i]));
  for (const f of fs.readdirSync(opt.decisions).filter(f => f.endsWith('.json'))) {
    const raw = JSON.parse(fs.readFileSync(path.join(opt.decisions, f), 'utf8'));
    const d = raw.data ?? raw;
    // ArtifactData's out_dir names each file after its doc id, spelling "~" as "@".
    const item = byDoc.get(raw.id ?? f.slice(0, -5).replace('@', '~'));
    if (!item) {
      counts.missing++;
      continue;
    }
    if (d.verdict === 'keep') {
      item.status = 'approved';
      delete item.reviewNote;
    } else if (d.verdict === 'drop') {
      item.status = 'rejected';
      delete item.reviewNote;
    } else if (d.verdict === 'fix') {
      item.status = 'draft';
      item.reviewNote = String(d.note || '').slice(0, 300);
    } else continue;
    counts[d.verdict]++;
  }
  const { errors } = validatePack(pack, `${packId}.json`);
  if (errors.length) {
    console.error('The pack would be invalid; nothing written:\n' + errors.join('\n'));
    process.exit(1);
  }
  fs.writeFileSync(file, JSON.stringify(pack, null, 2) + '\n');
  console.log(
    `${counts.keep} approved, ${counts.drop} rejected, ${counts.fix} to tweak` +
      (counts.missing ? `, ${counts.missing} decisions for items not in this pack (ignored)` : '') +
      '.',
  );
}
