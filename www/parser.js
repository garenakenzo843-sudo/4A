// Unity asset parser (UnityFS bundles + serialized files) — port of core AssetStudio ideas to browser JS
const td = new TextDecoder();
export class R {
  constructor(b, le = false) { this.b = b; this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); this.p = 0; this.le = le; }
  u8() { return this.v.getUint8(this.p++); }
  i8() { return this.v.getInt8(this.p++); }
  i16() { const x = this.v.getInt16(this.p, this.le); this.p += 2; return x; }
  u16() { const x = this.v.getUint16(this.p, this.le); this.p += 2; return x; }
  i32() { const x = this.v.getInt32(this.p, this.le); this.p += 4; return x; }
  u32() { const x = this.v.getUint32(this.p, this.le); this.p += 4; return x; }
  i64() { const x = this.v.getBigInt64(this.p, this.le); this.p += 8; return Number(x); }
  f32() { const x = this.v.getFloat32(this.p, this.le); this.p += 4; return x; }
  f64() { const x = this.v.getFloat64(this.p, this.le); this.p += 8; return x; }
  cstr() { const s = this.p; while (this.b[this.p]) this.p++; const r = td.decode(this.b.subarray(s, this.p)); this.p++; return r; }
  bytes(n) { const r = this.b.subarray(this.p, this.p + n); this.p += n; return r; }
  align(n = 4) { this.p = Math.ceil(this.p / n) * n; }
}

export const CLASSES = { 1: 'GameObject', 4: 'Transform', 21: 'Material', 23: 'MeshRenderer', 28: 'Texture2D', 33: 'MeshFilter', 43: 'Mesh', 48: 'Shader', 49: 'TextAsset', 74: 'AnimationClip', 83: 'AudioClip', 91: 'AnimatorController', 95: 'Animator', 114: 'MonoBehaviour', 115: 'MonoScript', 128: 'Font', 137: 'SkinnedMeshRenderer', 142: 'AssetBundle', 213: 'Sprite' };
export const className = id => CLASSES[id] || 'Class' + id;

export function lz4(src, size) {
  const dst = new Uint8Array(size); let s = 0, d = 0;
  while (s < src.length) {
    const t = src[s++]; let l = t >> 4;
    if (l === 15) { let x; do { x = src[s++]; l += x; } while (x === 255); }
    for (let i = 0; i < l; i++) dst[d++] = src[s++];
    if (s >= src.length || d >= size) break;
    const o = src[s] | (src[s + 1] << 8); s += 2; let m = t & 15;
    if (m === 15) { let x; do { x = src[s++]; m += x; } while (x === 255); }
    m += 4; for (let i = 0; i < m; i++) { dst[d] = dst[d - o]; d++; }
  }
  return dst;
}
function dec(data, type, size) {
  type &= 0x3f;
  if (type === 0) return data;
  if (type === 2 || type === 3) return lz4(data, size);
  throw new Error('บีบอัดแบบ LZMA ยังไม่รองรับ (รองรับ None/LZ4/LZ4HC) — LZMA compression not supported yet');
}

export function parseBundle(buf) {
  const r = new R(buf, false);
  if (r.cstr() !== 'UnityFS') throw new Error('ไม่ใช่ไฟล์ UnityFS');
  const ver = r.u32(); r.cstr(); r.cstr(); r.i64();
  const cs = r.u32(), us = r.u32(), fl = r.u32();
  if (ver >= 7) r.align(16);
  let info;
  if (fl & 0x80) { const sv = r.p; r.p = buf.length - cs; info = r.bytes(cs); r.p = sv; }
  else { info = r.bytes(cs); if (fl & 0x200) r.align(16); }
  const ir = new R(dec(info, fl, us), false); ir.p = 16;
  const blocks = []; let total = 0;
  for (let i = ir.i32(); i > 0; i--) { const u = ir.u32(), c = ir.u32(), f = ir.u16(); blocks.push({ u, c, f }); total += u; }
  const nodes = [];
  for (let i = ir.i32(); i > 0; i--) nodes.push({ offset: ir.i64(), size: ir.i64(), flags: ir.u32(), path: ir.cstr() });
  const data = new Uint8Array(total); let o = 0;
  for (const b of blocks) { data.set(dec(r.bytes(b.c), b.f, b.u), o); o += b.u; }
  return nodes.map(n => ({ ...n, data: data.subarray(n.offset, n.offset + n.size) }));
}

const COMMON = 'AABB,AnimationClip,AnimationCurve,AnimationState,Array,Base,BitField,bitset,bool,char,ColorRGBA,Component,data,deque,double,dynamic_array,FastPropertyName,first,float,Font,GameObject,Generic Mono,GradientNEW,GUID,GUIStyle,int,list,long long,map,Matrix4x4f,MdFour,MonoBehaviour,MonoScript,m_ByteSize,m_Curve,m_EditorClassIdentifier,m_EditorHideFlags,m_Enabled,m_ExtensionPtr,m_GameObject,m_Index,m_IsArray,m_IsStatic,m_MetaFlag,m_Name,m_ObjectHideFlags,m_PrefabInternal,m_PrefabParentObject,m_Script,m_StaticEditorFlags,m_Type,m_Version,Object,pair,PPtr<Component>,PPtr<GameObject>,PPtr<Material>,PPtr<MonoBehaviour>,PPtr<MonoScript>,PPtr<Object>,PPtr<Prefab>,PPtr<Sprite>,PPtr<TextAsset>,PPtr<Texture>,PPtr<Texture2D>,PPtr<Transform>,Prefab,Quaternionf,Rectf,RectInt,RectOffset,second,set,short,size,SInt16,SInt32,SInt64,SInt8,staticvector,string,TextAsset,TextMesh,Texture,Texture2D,Transform,TypelessData,UInt16,UInt32,UInt64,UInt8,unsigned int,unsigned long long,unsigned short,vector,Vector2f,Vector3f,Vector4f,m_ScriptingClassIdentifier,Gradient,Type*,int2_storage,int3_storage,BoundsInt,m_CorrespondingSourceObject,m_PrefabInstance,m_PrefabAsset,FileSize,Hash128'.split(',').join('\0') + '\0';
const cstrAt = (buf, o) => { let e = o; while (buf[e]) e++; return td.decode(buf.subarray(o, e)); };

function readTree(r, ver) {
  const n = r.i32(), sl = r.i32(), raw = [];
  for (let i = 0; i < n; i++) { const o = { level: 0 }; r.u16(); o.level = r.u8(); r.u8(); o.to = r.u32(); o.no = r.u32(); r.i32(); r.i32(); o.meta = r.u32(); if (ver >= 19) r.p += 8; raw.push(o); }
  const sb = r.bytes(sl), cb = new TextEncoder().encode(COMMON);
  const nm = o => (o & 0x80000000) ? cstrAt(cb, o & 0x7fffffff) : cstrAt(sb, o);
  const st = [];
  for (const o of raw) { o.type = nm(o.to); o.name = nm(o.no); o.ch = []; while (st.length && st[st.length - 1].level >= o.level) st.pop(); if (st.length) st[st.length - 1].ch.push(o); st.push(o); }
  return raw[0];
}

export function parseSerialized(buf, name = '') {
  const r = new R(buf, false);
  let metaSize = r.u32(), fileSize = r.u32(); const ver = r.u32(); let dataOff = r.u32(), le = false;
  if (ver >= 9) { le = r.u8() === 0; r.p += 3; }
  r.le = le;
  if (ver >= 22) { metaSize = r.u32(); fileSize = r.i64(); dataOff = r.i64(); r.i64(); }
  let unity = ''; if (ver >= 7) unity = r.cstr(); if (ver >= 8) r.i32();
  let hasTT = true; if (ver >= 13) hasTT = r.u8() !== 0;
  const types = [];
  for (let i = r.i32(); i > 0; i--) {
    const t = { classID: r.i32(), tree: null };
    if (ver >= 16) r.u8(); if (ver >= 17) r.i16();
    if (ver >= 13) { if ((ver < 16 && t.classID < 0) || (ver >= 16 && t.classID === 114)) r.p += 16; r.p += 16; }
    if (hasTT) { t.tree = readTree(r, ver); if (ver >= 21) for (let k = r.i32(); k > 0; k--) r.i32(); }
    types.push(t);
  }
  const big = ver >= 7 && ver < 14 ? r.i32() !== 0 : false;
  const objects = [];
  for (let i = r.i32(); i > 0; i--) {
    if (ver >= 14) r.align(4);
    const o = { pathID: (big || ver >= 14) ? r.i64() : r.i32() };
    o.start = ver >= 22 ? r.i64() : r.u32(); o.size = r.u32(); const typeID = r.i32();
    if (ver < 16) o.classID = r.u16(); else { o.classID = types[typeID]?.classID; }
    o.tree = types[typeID]?.tree || null;
    if (ver < 11) r.u16(); if (ver >= 11 && ver < 17) r.i16(); if (ver >= 15 && ver < 17) r.u8();
    objects.push(o);
  }
  return { name, ver, unity, le, hasTT, buf, dataOff, objects };
}

function rv(r, n) {
  let v;
  switch (n.type) {
    case 'SInt8': v = r.i8(); break;
    case 'UInt8': case 'char': v = r.u8(); break;
    case 'bool': v = r.u8() !== 0; break;
    case 'SInt16': case 'short': v = r.i16(); break;
    case 'UInt16': case 'unsigned short': v = r.u16(); break;
    case 'SInt32': case 'int': v = r.i32(); break;
    case 'UInt32': case 'unsigned int': case 'Type*': v = r.u32(); break;
    case 'SInt64': case 'long long': case 'UInt64': case 'unsigned long long': v = r.i64(); break;
    case 'float': v = r.f32(); break;
    case 'double': v = r.f64(); break;
    case 'string': { v = td.decode(r.bytes(r.i32())); r.align(); return v; }
    case 'TypelessData': { v = r.bytes(r.i32()); r.align(); return v; }
    default:
      if (n.ch.length === 1 && n.ch[0].type === 'Array') {
        const a = n.ch[0], cnt = r.i32(), el = a.ch[1];
        if (el.type === 'UInt8' || el.type === 'char') v = r.bytes(cnt);
        else { v = []; for (let i = 0; i < cnt; i++) v.push(rv(r, el)); }
        if (a.meta & 0x4000) r.align();
      } else { v = {}; for (const c of n.ch) v[c.name] = rv(r, c); }
  }
  if (n.meta & 0x4000) r.align();
  return v;
}
const objReader = (sf, o) => { const r = new R(sf.buf.subarray(sf.dataOff + o.start, sf.dataOff + o.start + o.size), sf.le); return r; };
export const rawBytes = (sf, o) => sf.buf.subarray(sf.dataOff + o.start, sf.dataOff + o.start + o.size);
export function readObject(sf, o) { if (!o.tree) return null; return rv(objReader(sf, o), o.tree); }
export function readName(sf, o) {
  const f = o.tree?.ch[0]; if (!f || f.name !== 'm_Name') return '';
  try { return rv(objReader(sf, o), f); } catch { return ''; }
}
