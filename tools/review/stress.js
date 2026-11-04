// Stress probe for the review copy (tools/review/build-review.sh): 25 mixed tears in the
// real WebKit view, driven by synthetic PointerEvents (background automation drags do not
// reach the page). Each round: either corner, slow or fast, sometimes a peek lift first,
// every sixth a partial tear that is let go and grabbed again, sometimes a hold, and often
// the next grab while the last sheet is still falling. It counts pulls that did not commit.
//
// Expected result (2 Nov 2026): "fails":0 and an idle end state (busy false, overlay
// hidden, 2D sheet visible). Before the NaN fix, 22 of 25 failed. It switches on the 2027
// test pad (off by default since 4 Nov) so every sheet can be torn. Change `seed` for a
// different pattern.
(() => {
  if (!window.__st && performance.now() > 2500) {
    window.__st = { fails: 0, n: 0, done: false };
    const S = window.__st;
    const pad = document.querySelector('#pad');
    if (!pad.checked) {
      pad.checked = true;
      pad.dispatchEvent(new Event('change'));
    }
    const host = document.querySelector('#canvasHost');
    const wait = ms => new Promise(f => setTimeout(f, ms));
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    (async () => {
      for (let k = 0; k < 25; k++) {
        const r = document.querySelector('#paper').getBoundingClientRect();
        const P = (x, y) => ({
          clientX: r.left + x * r.width,
          clientY: r.top + y * r.height,
          pointerId: 1,
          bubbles: true,
          button: 0,
          buttons: 1,
          pointerType: 'mouse',
          isPrimary: true,
        });
        const send = (type, x, y) => host.dispatchEvent(new PointerEvent(type, P(x, y)));
        const before = window.dayleaf.snapshot().day;
        const left = rnd() < 0.4;
        const x0 = left ? 0.04 : 0.96;
        const y0 = 0.95;
        const dir = left ? 1 : -1;
        const steps = 15 + Math.floor(rnd() * 50);
        const partial = k % 6 === 3;
        if (rnd() < 0.3) {
          // A peek lift first.
          send('pointerdown', x0, y0);
          for (let i = 1; i <= 20; i++) {
            send('pointermove', x0 + dir * 0.012 * i, y0 - 0.025 * i);
            await wait(12);
          }
          send('pointerup', x0, y0 - 0.5);
          await wait(300);
        }
        send('pointerenter', x0, y0);
        send('pointerdown', x0, y0);
        let x = x0;
        let y = y0;
        const total = partial ? 0.25 : 0.6;
        for (let i = 1; i <= steps; i++) {
          const f = i / steps;
          x = x0 + dir * 0.18 * f * (total / 0.6);
          y = y0 + total * f;
          send('pointermove', x, y);
          await wait(12);
        }
        if (partial) {
          send('pointerup', x, y);
          await wait(600);
          send('pointerdown', x0, y0);
          for (let i = 1; i <= 30; i++) {
            const f = i / 30;
            send('pointermove', x0 + dir * 0.2 * f, y0 + 0.65 * f);
            await wait(12);
          }
        }
        if (rnd() < 0.3) await wait(400 + rnd() * 800); // hold the torn sheet a while
        send('pointerup', x + dir * 0.05, y);
        await wait(80);
        S.n++;
        if (window.dayleaf.snapshot().day === before) S.fails++;
        await wait(rnd() < 0.5 ? 150 : 900); // often grab the next one while this one falls
      }
      await wait(5000);
      S.end = {
        ...window.dayleaf.snapshot(),
        layer: document.querySelector('#tearLayer')?.style.display,
        top: document.querySelector('#top').style.visibility,
      };
      S.done = true;
    })();
  }
  return JSON.stringify(window.__st || {});
})();
