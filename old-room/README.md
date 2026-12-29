# ห้องเก่า (เก็บไว้เผื่ออยากกลับไปใช้)

ห้องไม้อบอุ่นที่มีมาลัย มะลิ กระดานตอน และสตูดิโอ ON AIR แบบ pixel art ใช้ถึงวันที่ 29 ธ.ค. 2026 หน้าเว็บตอนนี้ไม่ได้ใช้ไฟล์ในนี้

ถ้าจะเอากลับมา: ย้าย `room.js` กับ `office.glb` ไปไว้ใน `public/`, `GLTFLoader.js` ไปไว้ใน `public/vendor/`, เพิ่ม `"/utils/BufferGeometryUtils.js": "/vendor/BufferGeometryUtils.js"` ใน import map ของ `index.html`, ใส่ `<script src="/art/girl.js"></script>` กับ `<script src="/art/boy.js"></script>` ก่อน `room.js` และเพิ่มสองไฟล์นี้ (จาก `style/`) ในตาราง `ART` ของ `server.js`
