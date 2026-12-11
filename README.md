# Unity Asset Studio Mobile

เวอร์ชันมือถือ (PWA) ของแนวคิด **AssetStudio for AOV** — เปิด Unity asset bundle แล้วดู/ค้นหา/export asset ได้ในเบราว์เซอร์ ไฟล์ไม่ถูกอัปโหลดไปไหน ประมวลผลในเครื่องทั้งหมด

## สร้าง APK ผ่าน GitHub (ไม่ต้องลงอะไรในเครื่อง)
1. สร้าง repo ใหม่บน GitHub แล้วอัปโหลด **ทุกไฟล์ในโฟลเดอร์นี้** (รวมโฟลเดอร์ `.github`) ขึ้น branch `main`
2. ไปที่แท็บ **Actions** → workflow **Build Android APK** (รันอัตโนมัติเมื่อ push หรือกด *Run workflow*)
3. รอ ~5–8 นาที → เปิดการรันที่สำเร็จ → หัวข้อ **Artifacts** → ดาวน์โหลด `AssetStudio-apk` (ZIP ข้างในคือ `app-debug.apk`)
4. ส่งไฟล์เข้ามือถือ → เปิดติดตั้ง (อนุญาต "ติดตั้งจากแหล่งที่ไม่รู้จัก")

การ export: แอปจะเปิดหน้าต่างแชร์ของ Android ให้เลือก "บันทึกลงไฟล์ / Drive"

### อยากได้เว็บแอปด้วย
workflow **Deploy to GitHub Pages** จะเผยแพร่โฟลเดอร์ `www` (Settings → Pages → Source: GitHub Actions)

### เปลี่ยนชื่อ/แพ็กเกจ
แก้ `appId` และ `appName` ใน `capacitor.config.json` ก่อน build (APK นี้เป็น debug-signed ติดตั้งใช้เองได้ ถ้าจะลง Play Store ต้องทำ release + keystore)

ทดสอบเว็บในเครื่อง: `npm run serve` แล้วเปิด http://localhost:8000

## ที่รองรับ (เทียบกับ AssetStudio)
| ฟีเจอร์ | สถานะ |
|---|---|
| UnityFS bundle (None / LZ4 / LZ4HC), serialized file | ✅ |
| รายการ asset + ค้นหา + กรองตามชนิด | ✅ |
| Texture2D → PNG (RGBA32, RGB24, ARGB32, BGRA32, RGB565, RGBA4444, Alpha8, DXT1, DXT5) + อ่านจาก .resS | ✅ |
| TextAsset, AudioClip (ออกเป็น .fsb ดิบ), Mesh → OBJ (pos/normal/UV) | ✅ |
| JSON dump ของทุก object, Raw export | ✅ (ต้องมี TypeTree สำหรับ JSON) |
| LZMA bundle, ASTC / ETC texture, FSB→WAV | ❌ ยังไม่ทำ |
| Export FBX / skin / animation / Live2D, Mesh แบบ compressed | ❌ ยังไม่ทำ (ใช้ AssetStudio บน PC) |
| Asset ที่ไม่มี TypeTree (ถูก strip) | ⚠️ ได้เฉพาะ raw |

ข้อควรระวัง: ใช้กับไฟล์ที่คุณมีสิทธิ์ใช้งานเท่านั้น และเคารพลิขสิทธิ์ของเกม/ผู้พัฒนา
อ้างอิงแนวคิดจาก AssetStudio (MIT) © Perfare, Radu, aelurum
