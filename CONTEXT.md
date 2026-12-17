# Paint Parade — ขบวนป่วนสี

บันทึกส่งต่องาน ณ 16 ธันวาคม 2026 ใน workspace `GAME-NAKA-LITE/games/paint-parade/` ใช้ภาษาไทยคุยกับผู้ใช้

## อัปเดตในเครื่อง 17 ธันวาคม 2026

แข่ง 120 วินาทีเต็ม เริ่มจับเวลาหลังโหวตและนับถอยหลัง เซิร์ฟเวอร์ใช้ [vote.js](vote.js) ร่วมกันสำหรับ LAN และ Naka Lite ดูวิธีเล่นใน [README](README.md) แก้รอบลาวาให้วนแอนิเมชันเดิม 5 จุด รวม 11 ครั้งต่อรอบ ข้อมูลหน้า Admin และภาพคู่มือเดิมยังระบุ 60 วินาที ควรปรับให้ตรงเมื่อเผยแพร่เวอร์ชันนี้

## สรุปปิดงาน 16 ธันวาคม 2026

ปิดงานพัฒนาและเพิ่มสื่อหน้าเกมรอบนี้แล้ว ไม่มีคำสั่งให้ Publish หรือเปลี่ยนรางวัล สถานะล่าสุดที่ตรวจใน [Naka Lite Admin](https://naka-lite-admin.naka.bot/games/6b22bd5cd8e3330271f6470c) หลังบันทึกคู่มือคือ **Draft** หมวด Party แบบ Match รองรับ 2–6 คน ใช้ slug `paint-parade` อย่าสร้างรายการซ้ำ

- [หน้าเกมบน Render](https://paint-parade.onrender.com/) เปิดได้จากเบราว์เซอร์และบันทึกเป็น Game address แล้ว [Render Dashboard](https://dashboard.render.com/web/srv-dchb6o2vcj2c73aht4og) แสดง deploy สำเร็จที่ `c516dba` จาก [GitHub](https://github.com/iceKos/paint-parade) ตรงกับ `main` และ `origin/main` ที่ตรวจในเครื่อง
- [สื่อหน้าเกม](media/nakalite/) มีปกกว้าง ปกแนวตั้ง โลโก้โปร่งใส และ [ภาพเล่นจริง 4 ภาพ](media/nakalite/gallery/) ตามลำดับ Town Square, Lava Lagoon, Candy Circuit และแผ่นสปริง ตามด้วย [How to Play](media/nakalite/en/paint-parade-how-to-play-en.webp) และ [Item Guide](media/nakalite/en/paint-parade-item-guide-en.webp) ภาษาอังกฤษ 1600 × 900 รวม 6 ภาพใน Screenshots ตรวจข้อความ Game saved แล้ว สื่อใน `media/` ยังไม่ได้เข้า Git เก็บไฟล์ไว้เมื่อย้ายเครื่อง
- [วิธีรันและตั้งค่า](README.md) ใช้ Node.js 22 ขึ้นไป รัน `npm ci` แล้ว `npm start` เปิด [localhost:5178](http://localhost:5178/) เล่น LAN หรือฝึกกับบอตได้ 120 วินาทีต่อรอบ ทุกสนามคำนวณสี 76 × 64 ช่องและคงเส้นพื้น 19 × 16 ช่อง
- ทดสอบ `npm test` ผ่าน 39 รายการตอนปิดงาน ผ่าน LAN จำลอง 6 คน และ [การทดสอบ iframe](tools/naka-smoke.js) สองคนกับ API จำลองครบ 60 วินาที ครอบคลุมการรีโหลด กลับที่นั่ง ส่งผลซ้ำเมื่อเจอ 503 และกลับล็อบบี้
- **ยังไม่ได้ยืนยันบน UAT จริง** หากผู้ใช้สั่งเปิดทดสอบ ให้ตรวจ [healthz](https://paint-parade.onrender.com/healthz) และสถานะ Admin ล่าสุดก่อน ตรวจว่าโฮสต์ใช้ `PLATFORM=naka` มี `NAKA_API_URL` และ `NAKA_SERVER_KEY` ของเกมนี้ โดยไม่เปิดเผยค่าคีย์ ตรวจที่เก็บคิวผลบนดิสก์ถาวร แล้วทดสอบเปิดจากปาร์ตี้และเทียบผลกับแพลตฟอร์ม การเปิด URL เกมโดยตรงทดสอบได้เฉพาะโหมดปกติ

## ระบบเกมปัจจุบัน

UI ทั้งหมดเป็นภาษาอังกฤษ เกมมีแรงเฉื่อย ดริฟต์ แรงกระแทกและไอเทม 8 แบบแล้ว ดูกติกาปัจจุบันใน README.md กด E หรือแตะช่องไอเทมเพื่อใช้ Space สำหรับบูสต์ เซิร์ฟเวอร์คำนวณสถานะใน match.js และ powers.js ส่ง events ผ่าน WebSocket ไปให้ web/fx.js วาดเอฟเฟกต์และสร้างเสียงด้วย Web Audio ส่วน web/render.js ใช้คลิป Drive, TurnLeft, TurnRight, Jump และ Celebrate โดยตัดแทร็ก Root และล้อออกเพื่อควบคุมตามฟิสิกส์ พร้อมผสมสีหน้าหลังอัปเดต mixer

ฉากในเกมใช้ web/square.webp จาก Blender เป็นพื้นหลังกล้องคงที่ และ GLB ทั้ง 6 ตัวแบบเรียลไทม์ คลิปขับรถและท่าชนะอยู่ใน web/render.js การเลี้ยวและความสูงตอนกระโดดใช้สถานะจากเซิร์ฟเวอร์ สนามไม่ได้ export ทั้งเมืองเป็น GLB ตัวเลือก 90 วินาทีและไอเท็มที่เขียนด้านล่างเป็นแนวคิดเดิม

เริ่มจาก [ภาพสนามที่ผู้ใช้เลือก](art/arena-concept.png) และ [ภาพออกแบบตัวละคร](art/character-lineup.png) แล้วดู [พรีวิวใบหน้าล่าสุด](art/Parade-Faces.mp4) ก่อนแก้โมเดลหรือทำฉาก ผู้ใช้ชอบ Poppy เวอร์ชัน Blender และอยากให้ภาพตอนเล่นใกล้ Artwork มากที่สุด

## สนามและการเลือกฉาก

สนาม Town Square, [Lava Lagoon](art/Paint-Parade-Lava.blend) และ [Candy Circuit](art/Paint-Parade-Candy.blend) ใช้หน้าโหวตใน web/app.js ร่วมกัน ผู้เล่นจริง 2 คนขึ้นไปโหวตก่อนแข่งทุกครั้ง ห้อง LAN กด Start Vote หรือ Vote & Play Again และ Naka Lite เปิดโหวตอัตโนมัติเมื่อครบทีม โหมดฝึกหรือเล่นกับบอตคนเดียวเลือกสนามเองได้ ทดสอบข้ามรอบด้วย tools/arena-check.js

สองสนามใหม่สร้างด้วย Blender 5.3 ใช้กล้องและกริดเดิม เก็บงานฉากใน art/ และเรนเดอร์ WebP สำหรับเบราว์เซอร์ใน web/ สร้างซ้ำด้วย `blender -b art/Paint-Parade-Arena.blend -P tools/arenas.py -- lava` แล้วใช้ `cwebp -q 94 art/lava.png -o web/lava.webp` เปลี่ยน lava เป็น candy สำหรับสนามขนม คำสั่งสร้างซ้ำเขียนทับไฟล์ปลายทาง กติกาใน web/rules.js และ match.js เอฟเฟกต์ใน web/render.js

## Fountain 3D

[หัวฉีด Blender](art/Fountain.blend) · [ฉากพรีวิวพร้อมน้ำ](art/Fountain-Preview.blend) · [GLB](art/models/Fountain.glb) · [ภาพเคลื่อนไหว](art/Fountain.gif)

tools/fountain.py สร้างฐาน ตัวถัง Pump ปากท่อ Spout ฝาบน Piston และจุด Outlet ที่ปลายท่อ ส่วน tools/fountain_preview.py ใช้กับ Fountain.blend เพื่อสร้างฉากเรนเดอร์แยก รวมสายน้ำและละออง สคริปต์จะเขียนทับไฟล์ที่สร้างเมื่อรันใหม่

ในเกม tools/bake.py ซ่อน Fountain และ Spring ก่อนเรนเดอร์พื้นใหม่ web/render.js อ่านตำแหน่ง Outlet จาก GLB ทุกเฟรมแล้วคำนวณเส้นน้ำตามตำแหน่งตอนปล่อย คลิป 30 fps เริ่มก่อนล้างสี 1.5 วินาที วาล์วเปิดเฟรม 34 น้ำถึงพื้นเฟรม 46 และปิดเฟรม 66 ส่วนสายน้ำในเกมยังใช้ Canvas ให้ตรงกับพื้นที่ล้างสีเดิม

## Spring Pad 3D

[Blender](art/SpringPad.blend) · [GLB](art/models/SpringPad.glb) · [โมเดลเคลื่อนไหว](art/SpringPad.gif) · [พรีวิวในเกม](art/SpringPad-Gameplay.mp4)

สคริปต์ tools/spring_pad.py สร้างไฟล์ต้นฉบับและส่งออก GLB สำหรับเกม หากแก้โมเดลด้วยมือให้สำรองไฟล์ก่อนรันสคริปต์ใหม่ ฉาก web/square.webp เรนเดอร์แยกโดย tools/bake.py ซ่อนแผ่นเดิมแล้ว ฐาน แผ่นบน Deck และขดสปริง Helix ใช้วัสดุร่วมกัน กดที่เฟรม 1 ยุบต่ำสุดเฟรม 7 ดีดตัวเฟรม 10 แล้วหยุดสั่นที่เฟรม 26

เซิร์ฟเวอร์ส่ง padTick พร้อม press และ jump ไปให้ทุกเครื่อง ใช้เวลาในเกม 30 Hz ตรงกับ Blender 30 fps ตำแหน่งและเวลาอยู่ใน web/rules.js การเคลื่อนรถอยู่ใน match.js ฝั่งเว็บใช้ web/render.js อ่านระดับ Deck จากคลิปเพื่อให้ล้อแนบกับแผ่น มีเอฟเฟกต์แสงและเสียงใน web/fx.js กดลง 9 tick จากนั้นลอย 21 tick ช่วงนี้ไม่ทาสี ไม่ใช้ไอเทมและบูสต์

## Item Box 3D

[ต้นฉบับ Blender](art/ItemBox.blend) · [พรีวิวเด้ง](art/ItemBox.gif) · [โมเดลในเกม](art/models/ItemBox.glb) · [วิดีโอในสนาม](art/ItemBox-Gameplay.mp4)

กล่อง ฝา และโบมีคีย์เฟรมแยกกัน เล่นวนเฟรม 1–48 ที่ 30 fps เฟรม 49 ตรงกับเฟรมแรกสำหรับรอยต่อ GLB มี 3 เมช ใช้สีบน vertex ร่วมกับวัสดุเดียวและคลิปเดียว 1.6 วินาที ใน web/render.js ฟังก์ชัน gifts ใช้เวลาจากเซิร์ฟเวอร์และเหลื่อมจังหวะตามช่องกล่อง เมื่อเก็บแล้วหมุนหาย 0.3 วินาทีโดยไม่กระทบกติกา เก็บภาพ 2D สำรองใน web/fx.js สำหรับช่วงโหลดหรือกรณีไม่มี WebGL สคริปต์ tools/item_box.py สร้างโมเดลใหม่จากศูนย์และเขียนทับ .blend, .png และ .glb จึงควรเก็บสำเนาก่อนแก้ด้วยมือ

## เกมที่ผู้ใช้เลือก

เกมปาร์ตี้บนเบราว์เซอร์สำหรับ Naka Lite แข่งกัน 2–6 คน คนละสี ขับรถลูกกลิ้งทาพื้น ทาทับสีเพื่อนได้ ใครครองพื้นที่มากที่สุดเมื่อหมดเวลาชนะรอบนั้น ผู้ใช้ให้ความสำคัญกับกติกาที่เข้าใจได้ทันที ภาพสวยสดใส การแกล้งและเอาคืนเพื่อน และความรู้สึกอยากกดเล่นอีกรอบ

การทาทับคือกลไกหลักที่สร้างจังหวะพลิกเกม สมมติสนามมี 100 ช่องที่ทาได้ ถ้าแดงยึด 5 ช่องของน้ำเงิน แดงได้เพิ่ม 5 จุดเปอร์เซ็นต์ น้ำเงินเสีย 5 จุดเปอร์เซ็นต์ ช่องว่างที่ทาครั้งแรกเพิ่มคะแนนให้ผู้ทาฝ่ายเดียว ให้ผู้เล่นเห็นสีเปลี่ยนใต้ลูกกลิ้งและเห็นคะแนนเปลี่ยนทันที

### ทิศทางภาพและการควบคุม

- กล้องมุมสูงเฉียง เห็นทั้งลานเมืองของเล่น กระเบื้องสีครีม นาฬิกาดอกไม้กลางลาน อาคารสีพาสเทล กันสาด ธงราว และต้นไม้รอบขอบสนาม รถกับสีบนพื้นต้องอ่านออกแม้ย่อบนมือถือ
- ภาพต้นแบบแสดง 4 คน การออกแบบจริงต้องรองรับถึง 6 คน มีป้ายผู้เล่นเหนือหัว เปอร์เซ็นต์สีของแต่ละคนและเวลาบน HUD ตัวเลขในภาพเป็นตัวอย่างประกอบภาพ
- แผ่นสปริงดีดให้รถข้ามช่องโดยทาสีไม่ได้ตอนลอย หัวฉีดน้ำล้างสีให้กลับเป็นพื้นว่าง มีสัญญาณเตือนก่อนทำงาน ทั้งสองอย่างอยู่ในภาพคอนเซปต์
- ผู้เล่นทุกคนควบคุมง่ายด้วย WASD หรือจอยสัมผัส และปุ่มใช้ไอเท็ม แนวคิดคือให้รถทาสีอัตโนมัติเมื่อเคลื่อนที่ ลูกกลิ้งหมุน มีสีสะบัดและเสียงกลิ้ง

### กติกาที่ใช้แทนแนวคิดเดิม

ใช้รอบเดียว 120 วินาที ใครครองพื้นที่สีมากที่สุดเมื่อหมดเวลาชนะ คะแนนเท่ากันได้อันดับร่วม ดูไอเทม 8 ชนิดใน [rules.js](web/rules.js) และกลไกจริงใน [powers.js](powers.js) แนวคิด 90 วินาที 3 รอบเป็นข้อมูลเก่า

## ไฟล์ที่ใช้ต่อ

| ไฟล์ | ใช้ทำอะไร |
| --- | --- |
| [Paint-Parade-Arena.blend](art/Paint-Parade-Arena.blend) | **ฉากสนาม** ลาน 19 × 16 ช่อง มีนาฬิกาดอกไม้ แท่นกระโดด หัวฉีดน้ำ และตัวละคร 6 ตัว กล้อง `Play • Town Square` กด F12 ที่เฟรม 1 เพื่อเรนเดอร์ ปิดคอลเลกชัน `10 • HUD \| preview only` ทั้งใน viewport และ render เพื่อดูฉากโดยไม่มี UI |
| [Paint-Parade-Animated.blend](art/Paint-Parade-Animated.blend) | **ต้นฉบับแอนิเมชัน** ทั้งทีม มี Rig, NLA และ Shape Keys ของใบหน้า เปิดใน Blender 5.3 แล้วกด Play เพื่อดูเฟรม 1–330 ที่ 30 fps |
| [models/](art/models/) | GLB ล่าสุดรายตัว รวมรถ โครงกระดูก และคลิปร่างกายกับใบหน้าในไฟล์เดียว ใช้โหลดในเกม ชื่อไฟล์แยกตัวพิมพ์ใหญ่เล็ก |
| [Parade-Faces.mp4](art/Parade-Faces.mp4) | พรีวิวระยะใกล้ของ GLB รุ่นล่าสุด 11 วินาที มีป้ายชื่อและท่าที่กำลังเล่น |
| [Parade-Motion.mp4](art/Parade-Motion.mp4) | พรีวิวเต็มตัวรุ่นก่อนเพิ่มใบหน้า ใช้ดูการเคลื่อนรถ รอยสีในวิดีโอเป็นเอฟเฟกต์พรีวิว |
| [Paint-Parade.blend](art/Paint-Parade.blend) · [ภาพเรนเดอร์รวม](art/Paint-Parade.png) | รุ่น Rig ก่อนทำแอนิเมชัน เก็บไว้เทียบสัดส่วนและวัสดุ |
| [Poppy.blend](art/Poppy.blend) · [ภาพเรนเดอร์ Poppy](art/Poppy.png) | โมเดลต้นแบบรายละเอียดสูง แยกชิ้นส่วนสำหรับอ้างอิงงานปั้น |

ฉากสนามจัดท่าสำหรับภาพนิ่งเฟรมเดียว ปิด NLA ใบหน้าเฉพาะไฟล์ฉากเพื่อกำหนดรอยยิ้มเอง วาง Mint ลอยเหนือพื้น รอยสี น้ำ เส้นกระโดด ป้าย และคะแนนเป็นภาพจำลอง ยังไม่มีระบบคำนวณขณะเล่น ฉากนี้ใช้ดูทิศทางภาพ ยังไม่ได้ลดจำนวนวัตถุหรือส่งออกสนามสำหรับเว็บ

### ตัวละครและจำนวนสามเหลี่ยมของ GLB รุ่นที่มีใบหน้า

| ตัวละคร | สีและเอกลักษณ์ | สามเหลี่ยมรวมรถและหน้า |
| --- | --- | ---: |
| [Poppy](art/models/Poppy.glb) | แดง ผมแกละ ดอกไม้ | 19,751 |
| [Kai](art/models/Kai.glb) | น้ำเงิน ผมปัด ตราดาว | 18,775 |
| [Sunny](art/models/Sunny.glb) | เหลือง ผมมวยคู่ ตายิ้ม | 19,078 |
| [Mint](art/models/Mint.glb) | เขียวมิ้นต์ ผมเปียเป็นปล้อง ใบโคลเวอร์ | 18,958 |
| [Vio](art/models/Vio.glb) | ม่วง ผมบ๊อบ ต่างหู พระจันทร์ ชอบขยิบตา | 20,743 |
| [Tango](art/models/Tango.glb) | ส้ม ผมหยิก กระ แว่นนักบิน สายฟ้า | 21,001 |

## การเล่นแอนิเมชัน

ใช้ `GLTFLoader` โหลดทั้ง `gltf.scene` แล้วสร้าง `AnimationMixer` ต่อผู้เล่น ให้ mixer ครอบคลุมทั้งกระดูกและใบหน้า เรียกคลิปด้วยชื่อจาก `gltf.animations` แล้วอัปเดตด้วยเวลาเป็นวินาที ชื่อ Action ใน Blender มีชื่อผู้เล่นนำหน้า ส่วนชื่อคลิปใน GLB ตรงตามตาราง

| คลิป GLB | เฟรม Blender | เวลาในวิดีโอ | พฤติกรรม |
| --- | --- | --- | --- |
| `Drive` | 1–60 | 0–2 วินาที | ลูกกลิ้งและล้อหมุน ขยับตัว ผ้าคลุม ขนนก กะพริบตาและเหลือบมอง |
| `TurnLeft` | 61–120 | 2–4 วินาที | มองก่อนเข้าโค้ง เอียงซ้ายแล้วคืนท่า |
| `TurnRight` | 121–180 | 4–6 วินาที | มองก่อนเข้าโค้ง เอียงขวาแล้วคืนท่า |
| `Jump` | 181–240 | 6–8 วินาที | ย่อตัว ยกทั้งรถขึ้น ทำหน้าตกใจ มองลงและหลับตาตอนลงพื้น |
| `Celebrate` | 241–330 | 8–11 วินาที | ชูมือ หัวเราะ ตายิ้มหรือขยิบตาตามตัวละคร |

- คลิปขับอยู่กับที่ ให้เกมขยับตำแหน่งบนพื้นผ่านกลุ่มแม่ คลิปเลี้ยวมีการหันรถชั่วคราวประมาณ 24° และคืนท่า คลิปกระโดดมีความสูงใน `Root` อยู่แล้ว ระวังบวกมุมเลี้ยวหรือความสูงซ้ำเมื่อเชื่อมฟิสิกส์เกม
- ใน Blender มี `Grip_IK.L` และ `Grip_IK.R` คุมมือที่แฮนด์ กระดูก `Roller`, `Wheel.L`, `Wheel.R` หมุนแกน X ในพื้นที่ของกระดูก รัศมีลูกกลิ้ง 0.5 และล้อหลัง 0.285 หน่วยโมเดล คลิปใน GLB มีการเคลื่อนไหวที่คำนวณจาก IK แล้ว
- ใบหน้าเป็นเมชแยกชื่อ `<ชื่อ>_Face` เช่น `Poppy_Face` ใน GLB อยู่ใต้กระดูก `Head` ใช้ vertex colors ทั้งตัวและหน้า ถ้าโหลดเฉพาะ SkinnedMesh จะขาดใบหน้า
- Shape Keys 12 ตัวต่อคน ได้แก่ `Blink.L`, `Blink.R`, `Joy.L`, `Joy.R`, `LookLeft`, `LookRight`, `LookUp`, `LookDown`, `BrowRaise`, `Focus`, `Laugh`, `Amazed` น้ำหนักอยู่ในคลิปเดิม หากต้องการควบคุมสีหน้าจากเหตุการณ์ในเกม ให้ผสมค่าน้ำหนักหลัง `mixer.update()` หรือแยกแทร็กใบหน้าเพื่อหลีกเลี่ยงการเขียนทับ
- ตรวจแล้วว่า Blender เปิดไฟล์และประเมินคีย์ใบหน้าได้ และ Three.js โหลด GLB ทั้ง 6 ไฟล์ เล่นครบ 30 คลิป ตรวจน้ำหนักสีหน้าและการกลับสู่ท่าเริ่มต้นแล้ว วัด FPS ด้วยการเล่นซ้ำใน Chrome บนเดสก์ท็อปแล้ว ยังไม่ได้วัดบนมือถือจริง
- งานรอบก่อนประกอบคลิปและ morph targets ลง GLB ด้วยสคริปต์เฉพาะกิจ สคริปต์อยู่ในพื้นที่ชั่วคราวของเครื่องและอาจหายได้ การส่งออกใหม่จาก Blender ควรทำลงไฟล์ทดลองก่อน แล้วตรวจใน Three.js ว่ามี 5 คลิปต่อคน ใบหน้าติดตามหัวครบ และแต่ละคลิปมีแทร็กน้ำหนักใบหน้าควบคู่กับกระดูก

## จุดเริ่มต้นสำหรับงานต่อไป

ทดสอบบนอุปกรณ์จริงใน LAN โดยเฉพาะการบังคับบนมือถือและ FPS แล้วปรับความแรงบูสต์และบอตตามผลเล่นจริง การทดสอบที่ทำแล้วใช้เบราว์เซอร์บนเครื่องเดียวและ WebSocket จำลองหลายคน ดูคำสั่งใน README

ใน workspace นี้เกมอื่นเป็น Git repo แยกกัน ให้ทำงานในโฟลเดอร์เกมที่เกี่ยวข้อง

- [บริบท workspace](../../CONTEXT.md) และ [Market Dash](../shopping-cart-chaos/README.md) มีตัวอย่างห้องหลายคน การควบคุมมือถือ และเซิร์ฟเวอร์ Node.js + WebSocket
- [Putt Pocket](../putt-pocket/README.md) ใช้ Three.js, TypeScript และ Vite มี [คู่มือเชื่อมแพลตฟอร์ม](../putt-pocket/docs/game-integration-guide.md) และ [Game Kit](../putt-pocket/docs/game-kit/README.md) สำหรับตรวจ launch token ฝั่งเซิร์ฟเวอร์ รับ roster ส่งอันดับและคะแนน และสื่อสารกับ iframe
- [Naka Lite UAT](https://naka-lite-frontend.naka.bot/) เป็นเว็บฝั่งผู้เล่นที่ผู้ใช้ระบุ [Game Cloud](../../game-cloud/README.md) เป็นระบบ deploy ภายใน ส่วน Paint Parade ใช้ Render ตามลิงก์ด้านบน

### Lava Lagoon eruption
[Editable Blender timeline](art/Lava-Eruption.blend) · [Preview](art/Lava-Eruption.gif) · [Gameplay](art/Lava-Gameplay.mp4)

Run `blender -b art/Paint-Parade-Lava.blend -P tools/volcano.py -- animate` to rebuild the scene and art/models/Volcano.glb after changing vents in web/rules.js. Use `-- bake` instead to rebuild web/volcano-base.webp with cwebp. Keep web/lava.webp for the picker and fallback. Each 90-frame section starts at the warning, launches at offset 24 and impacts at offset 60. Three.js seeks from the match tick at 30 Hz. The Blender target tiles are preview-only. Run npm test to check all five landing coordinates against the rules.

### Candy Circuit speed strips
[Blender](art/CandyPad.blend) · [Preview](art/CandyPad.gif) · [In game](art/CandyPad-Gameplay.mp4)

Rebuild with `blender -b -t 8 -P tools/candy_pad.py -- movie`. Frames 1–30 cycle the arrows, then frames 31–60 animate contact and the sugar stars. The four instances share geometry but use independent mixers. Match.stripTicks records the last boost per pad in web/rules.js candyPads order. Boost direction follows the driver, including side entries. Keep frame rate at 30 Hz.

### Match music
All arenas use a 30-second, two-pass adaptation of the opening strain of Scott Joplin’s [The Entertainer (John Stark, 1902)](https://www.loc.gov/item/2023864238/). Rebuild web/entertainer.mp3 with `node tools/ragtime.js` and FFmpeg. All voices are synthesized locally. The sound toggle controls music and effects. The game uses the match tick for playback offset and lowers the music during the final five seconds.

### Fine paint and WebSocket state
Each 19 × 16 arena uses a 76 × 64 paint grid. The original floor and hazard masks remain in tile units. Each playable tile contains 16 scoring cells, giving 4,576 playable cells. See web/grid.js and web/rules.js. The roller and item radii still use world coordinates.

On the first queued game frame of each round, clearPaint tells the client to allocate an empty Uint8Array. Apply paint runs in WebSocket order even when rendering skips frames. An absent paint field leaves all cells untouched. Owners 1–6 correspond to driver IDs 0–5 and zero clears paint. The server tracks a separate baseline per connection so skipped sends coalesce into the next update. Cars, scores and events remain part of the regular snapshot. Refresh all clients when upgrading from full-board messages.

Run npm test, then node tools/room-check.js and node tools/six-check.js against a running server.

### Rounded roller paint
web/grid.js traces the exposed cell edges, pins junctions and smooths closed loops. web/render.js draws quadratic curves, a thin rim and deterministic droplets before the original tile seams. Edge details are cosmetic. Scoring and the network remain on the 76 × 64 ownership grid. [Gameplay capture](art/Roller-Paint.mp4)

### Performance and repeatable checks
web/motion.js interpolates the last two server poses over one tick without extrapolation. Render-only state is separate from scoring. The WebGL drawing buffer tracks physical viewport pixels up to 1600 × 900. The static camera projection is cached. Idle Candy pads share five instanced meshes, while pressed pads use their independent Blender mixers. Hidden volcanic particles are culled. The animation loop stops outside matches after the results transition.

The server caches asynchronous gzip output by file size and modification time for text and GLB files. Connections at the same board baseline share a serialized snapshot. Backlogged peers retain their previous immutable board until their next send.

Run npm test. With npm start running, node tools/asset-check.js verifies raw and compressed assets. The optional node tools/perf-check.cjs requires Chrome and Playwright on Node's module path. It replays seeded six-bot endgame frames locally in a 1600 × 900 browser window. Set BEFORE to a saved folder of previous app.js, fx.js, grid.js and render.js files for comparison. The cpu field measures elapsed JS draw time including command submission, not GPU completion. The benchmark excludes initial loading and warm-up. Device performance can vary.

### Network protocol
The browser negotiates WebSocket subprotocol paint-v1. Lobby commands and room messages remain JSON. Game frames and 5-byte movement commands use web/wire.js. A socket without that subprotocol retains the JSON format. Each binary frame is a complete set of visual poses plus sparse status timers and incremental paint. clearPaint carries UTF-8 names in car order. Server physics and integer scores are authoritative. Change the protocol version when changing field order, timer widths or arena IDs.

broadcast.js skips intermediate sends on a backed-up socket and computes its next paint patch against its last queued board. The final frame is always queued. Transient cosmetic effects on skipped ticks may be missed. Motion handles grouped deliveries without building a playback queue. Continuous touch steering is capped at twice the simulation frequency, while stop, boost, item and keyboard changes are immediate.

On a running local server use node tools/network-check.js to compare one JSON and five binary players for 180 live ticks. The reported bytes exclude framing and transport overhead. node tools/room-check.js tests binary rematches, node tools/six-check.js tests legacy compatibility. The network-check --legacy flag uses JSON for all six.

### Naka Lite
Use the [game spec](docs/GAME-SPEC.md) and README for setup. The platform channel uses the existing binary protocol at ./ws/naka. Room codes remain isolated on the standalone channel. Server code is under naka/, adapted from the workspace Game Kit. Test with npm test and tools/naka-smoke.js. The Render host and Admin draft exist. Confirm live configuration and real UAT results separately. Platform sessions use a server-managed vote, wait up to 90 seconds for the full roster, allow 30 seconds to reconnect and never fill seats with bots.
