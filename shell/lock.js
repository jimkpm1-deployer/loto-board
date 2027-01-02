// Shared by the password page and sw.js. The password is never kept: only a key that cannot be read back out.
const Lock = {
  idb: () => new Promise((y, n) => { const r = indexedDB.open('loto-lock', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); }),
  async store(mode, f) { const d = await Lock.idb(); try { return await new Promise((y, n) => { const t = d.transaction('k', mode), r = f(t.objectStore('k')); t.oncomplete = () => y(r.result); t.onerror = t.onabort = () => n(t.error); }); } finally { d.close(); } },
  get: () => Lock.store('readonly', s => s.get('key')).catch(() => null),
  put: k => Lock.store('readwrite', s => s.put(k, 'key')),
  async derive(pw) {
    const e = new TextEncoder(), m = await crypto.subtle.importKey('raw', e.encode(pw.toUpperCase().replace(/[^A-Z0-9]/g, '')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: e.encode('loto-board-v1')}, m, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
  },
  async open(k, buf) {
    const z = await crypto.subtle.decrypt({name: 'AES-GCM', iv: buf.slice(0, 12)}, k, buf.slice(12));
    return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
};
