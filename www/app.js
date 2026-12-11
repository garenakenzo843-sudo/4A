import { parseBundle, parseSerialized, readObject, readName, rawBytes, className } from './parser.js';
import { decodeTexture, meshToOBJ, TEX_FORMATS } from './decode.js';
const $ = id => document.getElementById(id);
const res = new Map(), assets = []; // res: basename -> bytes (bundle nodes / .resS)
const base = p => p.split('/').pop();
const status = (s, add) => { $('status').textContent = add ? $('status').textContent + '\n' + s : s; };

$('f').onchange = async e => {
  assets.length = 0; res.clear(); status('กำลังอ่านไฟล์…');
  const pending = [];
  for (const f of e.target.files) {
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      if (new TextDecoder().decode(buf.subarray(0, 7)) === 'UnityFS') {
        for (const n of parseBundle(buf)) { if (n.flags & 4) pending.push([n.path, n.data]); else res.set(base(n.path), n.data); }
      } else if (/\.(ress|resource|ressource)$/i.test(f.name)) res.set(f.name, buf);
      else pending.push([f.name, buf]);
    } catch (err) { status(`✗ ${f.name}: ${err.message}`, true); }
  }
  for (const [name, buf] of pending) {
    try {
      const sf = parseSerialized(buf, name);
      for (const o of sf.objects) assets.push({ sf, o, cls: className(o.classID), name: readName(sf, o) || '' });
      status(`✓ ${name} (Unity ${sf.unity || '?'}, ${sf.objects.length} objects${sf.hasTT ? '' : ', ไม่มี TypeTree'})`, true);
    } catch (err) { status(`✗ ${name}: ${err.message}`, true); }
  }
  const types = [...new Set(assets.map(a => a.cls))].sort();
  $('t').innerHTML = '<option value="">ทุกชนิด</option>' + types.map(t => `<option>${t}</option>`).join('');
  render();
};
$('q').oninput = $('t').onchange = () => render();
function render() {
  const q = $('q').value.toLowerCase(), t = $('t').value;
  const m = assets.filter(a => (!t || a.cls === t) && (!q || a.name.toLowerCase().includes(q)));
  $('list').innerHTML = '';
  for (const a of m.slice(0, 400)) {
    const li = document.createElement('li');
    li.innerHTML = `<b></b><small>${a.cls}</small>`; li.firstChild.textContent = a.name || `#${a.o.pathID}`;
    li.onclick = () => openAsset(a); $('list').append(li);
  }
  if (m.length > 400) $('list').insertAdjacentHTML('beforeend', `<li><small>แสดง 400 จาก ${m.length} — ใช้ค้นหา/กรองเพื่อจำกัด</small></li>`);
  if (assets.length) $('q').placeholder = `ค้นหา (${m.length}/${assets.length} assets)`;
}
$('x').onclick = () => $('sheet').hidden = true;
const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const dl = async (data, name, type = 'application/octet-stream') => {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (native) { // Android WebView cannot download blob: URLs -> save to cache and open the share sheet ("Save to Files/Drive")
    const P = window.Capacitor.Plugins, u8 = new Uint8Array(await blob.arrayBuffer());
    const w = await P.Filesystem.writeFile({ path: name, data: b64(u8), directory: 'CACHE' });
    await P.Share.share({ title: name, url: w.uri, dialogTitle: 'บันทึก / แชร์ ' + name });
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const safe = a => (a.name || 'asset_' + a.o.pathID).replace(/[^\w.\-]+/g, '_');
const btn = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = async () => { try { await fn(); } catch (e) { alert(e.message); } }; $('da').append(b); };
const streamed = sd => { if (!sd || !sd.size) return null; const d = res.get(base(sd.path)); if (!d) throw new Error('ไม่พบไฟล์ ' + base(sd.path) + ' — เลือกไฟล์ .resS มาพร้อมกัน'); return d.subarray(sd.offset, sd.offset + sd.size); };
const jsonDump = o => JSON.stringify(o, (k, v) => v instanceof Uint8Array ? `<bytes ${v.length}>` : v, 2);

function openAsset(a) {
  $('dn').textContent = a.name || `#${a.o.pathID}`; $('dv').innerHTML = ''; $('da').innerHTML = '';
  $('di').textContent = `${a.cls} · pathID ${a.o.pathID} · ${a.o.size} bytes`; $('sheet').hidden = false;
  btn('⬇ Raw object', () => dl(rawBytes(a.sf, a.o), safe(a) + '.bin'));
  if (!a.o.tree) { $('dv').textContent = 'ไฟล์นี้ไม่มี TypeTree — export ได้เฉพาะ raw'; return; }
  let d; try { d = readObject(a.sf, a.o); } catch (e) { $('dv').textContent = 'อ่านไม่สำเร็จ: ' + e.message; return; }
  btn('⬇ JSON dump', () => dl(jsonDump(d), safe(a) + '.json', 'application/json'));
  try {
    if (a.cls === 'Texture2D') {
      const w = d.m_Width, h = d.m_Height, fmt = d.m_TextureFormat, img = streamed(d.m_StreamData) || d['image data'];
      $('di').textContent += ` · ${w}×${h} · ${TEX_FORMATS[fmt] || 'format ' + fmt}`;
      const px = img && img.length ? decodeTexture(fmt, w, h, img) : null;
      if (!px) { $('dv').textContent = 'ฟอร์แมตนี้ยังถอดรหัสในเบราว์เซอร์ไม่ได้ (เช่น ASTC/ETC) — โหลด raw ได้'; if (img) btn('⬇ Texture data', () => dl(img, safe(a) + '.' + (TEX_FORMATS[fmt] || fmt) + '.bin')); return; }
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); $('dv').append(c);
      btn('⬇ PNG', () => new Promise(ok => c.toBlob(b => ok(dl(b, safe(a) + '.png')))));
    } else if (a.cls === 'TextAsset') {
      const s = d.m_Script, txt = typeof s === 'string' ? s : new TextDecoder().decode(s);
      $('dv').innerHTML = '<pre></pre>'; $('dv').firstChild.textContent = txt.slice(0, 4000);
      btn('⬇ ไฟล์ข้อความ', () => dl(typeof s === 'string' ? s : s, safe(a) + '.txt'));
    } else if (a.cls === 'AudioClip') {
      const r = d.m_Resource, bytes = streamed(r) || d.m_AudioData;
      $('di').textContent += ` · ${bytes ? bytes.length : 0} bytes (FMOD FSB)`;
      if (bytes && bytes.length) btn('⬇ Audio (.fsb)', () => dl(bytes, safe(a) + '.fsb'));
    } else if (a.cls === 'Mesh') {
      const r = meshToOBJ(d, safe(a)); $('di').textContent += ` · ${r.verts} verts · ${r.tris} tris`;
      btn('⬇ OBJ', () => dl(r.text, safe(a) + '.obj', 'text/plain'));
    } else { $('dv').innerHTML = '<pre></pre>'; $('dv').firstChild.textContent = jsonDump(d).slice(0, 3000); }
  } catch (e) { $('dv').textContent = 'ผิดพลาด: ' + e.message; }
}
if ('serviceWorker' in navigator && !native) navigator.serviceWorker.register('sw.js');
