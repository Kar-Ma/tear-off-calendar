// Midnight probe for the review copy (tools/review/build-review.sh): leave the copy
// running over a night in which the Mac sleeps before midnight and wakes after it, then
// read the PROBE lines in its log. Each line has the clock, the sheet on top and whether
// the page knows that sheet is off today (the `offToday` class and Back to today).
//
// Started on a fresh install, the top sheet is yesterday's and `off` is false. At midnight
// that sheet becomes two days old, so `off` and `backToToday` must turn true without a
// relaunch (`up`, seconds since the page loaded, keeps counting). `clockBehind` is what the
// probe's own clock expects, for comparison: it is not the page's idea of today.
(() => {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const s = window.dayleaf.snapshot();
  const behind = Math.round((Date.parse(local) - Date.parse(s.day)) / 864e5);
  return JSON.stringify({
    at: `${local} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    day: s.day,
    clockBehind: behind,
    off: document.querySelector('#object').classList.contains('offToday'),
    backToToday: !!document.querySelector('#backToToday.shown'),
    up: Math.round(performance.now() / 1000),
  });
})();
