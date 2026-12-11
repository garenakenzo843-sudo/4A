// Texture2D -> RGBA, Mesh -> OBJ
const c565 = c => [((c >> 11) & 31) * 255 / 31 | 0, ((c >> 5) & 63) * 255 / 63 | 0, (c & 31) * 255 / 31 | 0];
function dxt(d, w, h, five) {
  const o = new Uint8ClampedArray(w * h * 4); let p = 0;
  for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
    const a = new Uint8Array(16).fill(255);
    if (five) {
      const a0 = d[p], a1 = d[p + 1], t = [a0, a1];
      if (a0 > a1) for (let i = 1; i < 7; i++) t.push(((7 - i) * a0 + i * a1) / 7 | 0);
      else { for (let i = 1; i < 5; i++) t.push(((5 - i) * a0 + i * a1) / 5 | 0); t.push(0, 255); }
      const b1 = d[p + 2] | d[p + 3] << 8 | d[p + 4] << 16, b2 = d[p + 5] | d[p + 6] << 8 | d[p + 7] << 16;
      for (let i = 0; i < 8; i++) { a[i] = t[(b1 >> (3 * i)) & 7]; a[8 + i] = t[(b2 >> (3 * i)) & 7]; }
      p += 8;
    }
    const k0 = d[p] | d[p + 1] << 8, k1 = d[p + 2] | d[p + 3] << 8, A = c565(k0), B = c565(k1), col = [A, B];
    if (k0 > k1) { col.push(A.map((x, i) => (2 * x + B[i]) / 3 | 0), A.map((x, i) => (x + 2 * B[i]) / 3 | 0)); }
    else { col.push(A.map((x, i) => (x + B[i]) / 2 | 0), [0, 0, 0]); }
    const idx = (d[p + 4] | d[p + 5] << 8 | d[p + 6] << 16 | d[p + 7] << 24) >>> 0; p += 8;
    for (let i = 0; i < 16; i++) {
      const x = bx + (i & 3), y = by + (i >> 2); if (x >= w || y >= h) continue;
      const ci = (idx >>> (2 * i)) & 3, c = col[ci], q = (y * w + x) * 4;
      o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2]; o[q + 3] = (!five && k0 <= k1 && ci === 3) ? 0 : a[i];
    }
  }
  return o;
}
export const TEX_FORMATS = { 1: 'Alpha8', 3: 'RGB24', 4: 'RGBA32', 5: 'ARGB32', 7: 'RGB565', 10: 'DXT1', 12: 'DXT5', 13: 'RGBA4444', 14: 'BGRA32', 34: 'ETC_RGB4', 45: 'ETC2_RGB', 47: 'ETC2_RGBA8', 48: 'ASTC_4x4', 49: 'ASTC_5x5', 50: 'ASTC_6x6', 51: 'ASTC_8x8', 52: 'ASTC_10x10', 53: 'ASTC_12x12' };
// returns RGBA Uint8ClampedArray (top-down) or null if format unsupported
export function decodeTexture(fmt, w, h, d) {
  const o = new Uint8ClampedArray(w * h * 4); let px;
  const each = (n, f) => { for (let i = 0; i < w * h; i++) f(i, i * n); };
  switch (fmt) {
    case 1: each(1, (i, s) => { o.set([255, 255, 255, d[s]], i * 4); }); break;
    case 3: each(3, (i, s) => { o.set([d[s], d[s + 1], d[s + 2], 255], i * 4); }); break;
    case 4: o.set(d.subarray(0, w * h * 4)); break;
    case 5: each(4, (i, s) => { o.set([d[s + 1], d[s + 2], d[s + 3], d[s]], i * 4); }); break;
    case 14: each(4, (i, s) => { o.set([d[s + 2], d[s + 1], d[s], d[s + 3]], i * 4); }); break;
    case 7: each(2, (i, s) => { const c = c565(d[s] | d[s + 1] << 8); o.set([...c, 255], i * 4); }); break;
    case 13: each(2, (i, s) => { const v = d[s] | d[s + 1] << 8; o.set([(v >> 12 & 15) * 17, (v >> 8 & 15) * 17, (v >> 4 & 15) * 17, (v & 15) * 17], i * 4); }); break;
    case 10: px = dxt(d, w, h, false); break;
    case 12: px = dxt(d, w, h, true); break;
    default: return null;
  }
  px = px || o;
  // Unity stores bottom-up: flip vertically
  const f = new Uint8ClampedArray(px.length), rw = w * 4;
  for (let y = 0; y < h; y++) f.set(px.subarray((h - 1 - y) * rw, (h - y) * rw), y * rw);
  return f;
}

const FSZ = [4, 2, 1, 1, 2, 2, 1, 1, 2, 2, 4, 4];
function half(h) { const s = h >> 15 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; return e === 0 ? s * 5.960464477539063e-8 * f : e === 31 ? (f ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + f / 1024); }
function rd(dv, p, f) {
  switch (f) { case 0: return dv.getFloat32(p, true); case 1: return half(dv.getUint16(p, true)); case 2: return dv.getUint8(p) / 255; case 3: return Math.max(dv.getInt8(p) / 127, -1);
    case 4: return dv.getUint16(p, true) / 65535; case 5: return Math.max(dv.getInt16(p, true) / 32767, -1); default: return 0; }
}
// Mesh (typetree-parsed object) -> OBJ text
export function meshToOBJ(m, name = 'mesh') {
  const vd = m.m_VertexData; if (!vd || !vd.m_VertexCount) throw new Error('Mesh แบบ compressed/ไม่มีข้อมูล vertex ยังไม่รองรับ');
  const n = vd.m_VertexCount, ch = vd.m_Channels, data = vd.m_DataSize;
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const stride = {}, soff = {};
  ch.forEach(c => { if (c.dimension) stride[c.stream] = (stride[c.stream] || 0) + (c.dimension & 15) * FSZ[c.format]; });
  let off = 0; Object.keys(stride).map(Number).sort((a, b) => a - b).forEach(s => { soff[s] = off; off += stride[s] * n; off = Math.ceil(off / 16) * 16; });
  const get = (ci, v) => { const c = ch[ci]; if (!c || !c.dimension) return null; const d = c.dimension & 15, base = soff[c.stream] + v * stride[c.stream] + c.offset, a = []; for (let k = 0; k < d; k++) a.push(rd(dv, base + k * FSZ[c.format], c.format)); return a; };
  const out = ['# exported by Unity Asset Studio Mobile', 'o ' + name]; const hasN = get(1, 0), hasUV = get(4, 0);
  for (let v = 0; v < n; v++) { const p = get(0, v); out.push(`v ${-p[0]} ${p[1]} ${p[2]}`); }
  if (hasUV) for (let v = 0; v < n; v++) { const t = get(4, v); out.push(`vt ${t[0]} ${t[1]}`); }
  if (hasN) for (let v = 0; v < n; v++) { const t = get(1, v); out.push(`vn ${-t[0]} ${t[1]} ${t[2]}`); }
  const ib = m.m_IndexBuffer, idv = new DataView(ib.buffer, ib.byteOffset, ib.byteLength), is32 = m.m_IndexFormat === 1, isz = is32 ? 4 : 2;
  const ref = i => { const s = i + 1; return hasUV && hasN ? `${s}/${s}/${s}` : hasUV ? `${s}/${s}` : hasN ? `${s}//${s}` : `${s}`; };
  let tris = 0;
  for (const sm of m.m_SubMeshes) {
    const idx = []; for (let i = 0; i < sm.indexCount; i++) idx.push(((is32 ? idv.getUint32(sm.firstByte + i * isz, true) : idv.getUint16(sm.firstByte + i * isz, true))) + (sm.baseVertex || 0));
    out.push('g sub' + tris);
    if (sm.topology === 0) for (let i = 0; i + 2 < idx.length; i += 3) { out.push(`f ${ref(idx[i])} ${ref(idx[i + 2])} ${ref(idx[i + 1])}`); tris++; }
    else if (sm.topology === 1) for (let i = 0; i + 2 < idx.length; i++) { if (idx[i] === idx[i + 1] || idx[i + 1] === idx[i + 2] || idx[i] === idx[i + 2]) continue; const [a, b, c] = i % 2 ? [idx[i], idx[i + 1], idx[i + 2]] : [idx[i], idx[i + 2], idx[i + 1]]; out.push(`f ${ref(a)} ${ref(b)} ${ref(c)}`); tris++; }
  }
  return { text: out.join('\n'), verts: n, tris };
}
