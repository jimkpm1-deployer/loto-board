// Opens and seals app.enc, which holds the whole app and its data.  LOTO_KEY=... node box.js open|seal <folder>
const fs = require('fs'), path = require('path'), zlib = require('zlib'), {webcrypto: {subtle}} = require('crypto'), rnd = n => require('crypto').randomBytes(n);
const [, , what, dir, box = path.join(__dirname, 'app.enc')] = process.argv;
const walk = (d, p = '') => fs.readdirSync(path.join(d, p), {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(d, p + e.name + '/') : [p + e.name]).sort();
const key = async () => {
  const k = (process.env.LOTO_KEY || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (k.length < 20) throw Error('LOTO_KEY is missing or not complete.');
  return subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: Buffer.from('loto-board-v1')}, await subtle.importKey('raw', Buffer.from(k), 'PBKDF2', false, ['deriveKey']), {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
};
const open = async k => { const b = fs.readFileSync(box); try { return zlib.gunzipSync(Buffer.from(await subtle.decrypt({name: 'AES-GCM', iv: b.subarray(0, 12)}, k, b.subarray(12)))).toString(); } catch { throw Error('LOTO_KEY does not open app.enc.'); } };
(async () => {
  const k = await key();
  if (what === 'open') {
    for (const [f, v] of Object.entries(JSON.parse(await open(k)))) { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, v); }
  } else if (what === 'seal') {
    const t = JSON.stringify(Object.fromEntries(walk(dir).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')])));
    if (fs.existsSync(box) && await open(k) === t) return console.log('Nothing changed.');
    const iv = rnd(12); fs.writeFileSync(box, Buffer.concat([iv, Buffer.from(await subtle.encrypt({name: 'AES-GCM', iv}, k, zlib.gzipSync(t, {level: 9})))])); console.log('Sealed.');
  } else throw Error('open or seal?');
})().catch(e => { console.error(`::error::${e.message}`); process.exit(1); });
