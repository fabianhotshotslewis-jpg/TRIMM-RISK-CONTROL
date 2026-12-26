// Keeps the records in a file on this computer, with one dated copy per day (last 30) in Documents.
const fs = require('fs'), path = require('path');
const COLS = ['projects', 'risks', 'materials', 'ledger', 'rework'];
const valid = (d) => !!d && COLS.every((c) => Array.isArray(d[c]));
const parse = (f) => { const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (!valid(d)) throw new Error('not a MERIDIAN records file'); return d; };
function put(file, text) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + '.tmp'; fs.writeFileSync(t, text); fs.renameSync(t, file); }
function load(file, starter, folder) {
  if (fs.existsSync(file)) {
    try { return { data: parse(file) }; } catch (e) {
      // never overwrite a damaged file: set it aside, then use the newest good copy
      fs.renameSync(file, file + '.damaged-' + Date.now());
      for (const f of copies(folder).reverse()) { try { const d = parse(path.join(folder, f)); put(file, JSON.stringify(d)); return { data: d, note: 'Your records file was damaged, so the backup from ' + f.slice(16, 26) + ' was opened.' }; } catch (x) { /* try the one before */ } }
      return { data: null, note: 'Your records file was damaged and no backup was found. The damaged file was kept.' };
    }
  }
  try { const d = parse(starter); put(file, JSON.stringify(d)); return { data: d }; } catch (e) { return { data: null }; }
}
const PATTERN = /^MERIDIAN-backup-\d{4}-\d{2}-\d{2}\.json$/;
function copies(folder) { try { return fs.readdirSync(folder).filter((f) => PATTERN.test(f)).sort(); } catch (e) { return []; } }
function save(file, folder, data, now = new Date()) {
  if (!valid(data)) return { ok: false };
  const text = JSON.stringify(data);
  put(file, text);
  try {
    const p = (n) => String(n).padStart(2, '0');
    put(path.join(folder, `MERIDIAN-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`), text);
    const all = copies(folder); while (all.length > 30) fs.unlinkSync(path.join(folder, all.shift()));
  } catch (e) { return { ok: true, backup: false }; }
  return { ok: true, backup: true };
}
module.exports = { load, save, parse, copies };
