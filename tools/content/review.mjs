// Local review tool for content packs: shows each item on the real sheet, says whether it
// fits its block with the real fonts, and approves, rejects or edits it with one key.
//
//   node tools/content/review.mjs [pack-id] [--port 4321] [--packs content/packs]
//   open http://localhost:4321
//
// It only listens on 127.0.0.1 and only reads and writes content/packs/*.json. Every save is
// validated (content/validate.js) and refused if it would break the build.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { validatePack } from '../../content/validate.js';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    port: { type: 'string', default: '4321' },
    // Review packs in another folder (e.g. a scratch copy) instead of content/packs.
    packs: { type: 'string', default: 'content/packs' },
  },
});
const PORT = Number(opt.port);
const PACKS_DIR = opt.packs;
const ID_RE = /^[a-z0-9-]+\.[a-z]{2}$/;
const here = path.dirname(new URL(import.meta.url).pathname);

const packFile = id => path.join(PACKS_DIR, `${id}.json`);
const readPack = id => JSON.parse(fs.readFileSync(packFile(id), 'utf8'));
const listPacks = () =>
  fs
    .readdirSync(PACKS_DIR)
    .filter(f => f.endsWith('.json'))
    .map(f => readPack(f.slice(0, -5)))
    .map(p => {
      const counts = { draft: 0, approved: 0, rejected: 0 };
      for (const i of p.items) counts[i.status] = (counts[i.status] || 0) + 1;
      return { id: p.id, title: p.title, slot: p.slot, lang: p.lang, counts };
    });

// The page script is bundled on each request, so edits to the sheet show up on reload.
async function bundle() {
  const out = await build({
    entryPoints: [path.join(here, 'review-page.js')],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'safari16',
  });
  return out.outputFiles[0].text;
}

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (req.method === 'GET' && url.pathname === '/')
      return send(res, 200, fs.readFileSync(path.join(here, 'review.html')), 'text/html');
    if (req.method === 'GET' && url.pathname === '/review.js')
      return send(res, 200, await bundle(), 'text/javascript');
    if (req.method === 'GET' && url.pathname === '/date.ttf')
      return send(res, 200, fs.readFileSync('assets/date.ttf'), 'font/ttf');
    if (req.method === 'GET' && url.pathname === '/api/packs')
      return send(res, 200, { packs: listPacks(), initial: positionals[0] || null });

    const id = url.searchParams.get('id');
    if (url.pathname === '/api/pack' && ID_RE.test(id || '') && fs.existsSync(packFile(id))) {
      if (req.method === 'GET') return send(res, 200, readPack(id));
      if (req.method === 'PUT') {
        let body = '';
        for await (const chunk of req) body += chunk;
        const pack = JSON.parse(body);
        if (pack.id !== id) return send(res, 400, { errors: ['pack id does not match'] });
        const { errors, warnings } = validatePack(pack, `${id}.json`);
        if (errors.length) return send(res, 400, { errors, warnings });
        fs.writeFileSync(packFile(id), JSON.stringify(pack, null, 2) + '\n');
        return send(res, 200, { ok: true, warnings });
      }
    }
    send(res, 404, { errors: ['not found'] });
  } catch (e) {
    send(res, 500, { errors: [String(e.message || e)] });
  }
});

server.listen(PORT, '127.0.0.1', () =>
  console.log(`Content review: http://localhost:${PORT}  (Ctrl-C to stop)`),
);
