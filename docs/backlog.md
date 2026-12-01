# Backlog — ปัญหาที่พักไว้จาก slice 1–7

รวบรวมจาก review รอบสุดท้ายของแต่ละ slice (2026-11-28 ถึง 2026-11-30) รายการที่แก้ไปแล้วใน slice ถัดมาไม่อยู่ในนี้
ลำดับในแต่ละหมวดคือความสำคัญโดยประมาณ (บนสุดควรทำก่อน)

## A. ควรแก้ก่อน deploy (slice 8) — แก้แล้ว 2026-12-01

| # | เรื่อง | วิธีแก้ | test |
|---|---|---|---|
| A1 | import CSV 200 คนอาจ timeout บน serverless (bcrypt ~10–20 วินาที) | `export const maxDuration = 60` ที่ `src/app/(app)/admin/users/page.tsx` (server action ใช้ค่าของหน้า) | – (ตั้งค่า ตรวจจริงตอน deploy) |
| A2 | `?team=` เป็นตัวเลขยาวเกิน int ทำให้ error 500 | `parseTeamId` ใน `src/lib/team-picker.ts` ใช้ทุกหน้าที่รับ `?team=` และ zod ของ report มี `.max(2147483647)` ทั้ง `activityReport` และ `achievementReport` | `src/lib/team-picker.test.ts`, `reports/queries.int.test.ts` "out-of-range team ids…" |
| A3 | ไฟล์ CSV ใหญ่เกิน 1 MB ถูก Next ตัดก่อนถึง action | เช็กขนาดใน browser ตอนเลือกไฟล์ แสดง "ไฟล์ใหญ่เกินไป (สูงสุด 200 KB)" และปิดปุ่มนำเข้า ค่าจำกัดแยกไว้ที่ `src/features/users/csv-limits.ts` (ไม่ดึง csv-parse ไปฝั่ง browser) | e2e "an oversized file is refused in the browser…" |
| A4 | แจ้งเตือนอาจหายถ้าหน้า Home พังหลังบันทึกว่าเห็นแล้ว | แยกเป็น `listUnseenDecisions` (อ่านอย่างเดียว) และ `markDecisionsSeen` ที่ browser เรียกหลังแสดงแจ้งเตือนจริง (`src/app/(app)/_home/notifications.tsx`) จึงไม่หายเพราะ render พังหรือ prefetch | `shop/service.int.test.ts` 2 test ใหม่, e2e รอ `data-seen="true"` ก่อน reload |

## B. UX ที่ผู้ใช้เห็นชัด — แก้แล้ว 2026-12-01

plan: `docs/superpowers/plans/2026-12-01-backlog-b-ux.md` · การตัดสินของเจ้าของโปรเจกต์: B7 admin ยกเลิกได้, B8 ปฏิเสธการย่อ, B10 ใช้ทีมตอนเช็กอิน

| # | เรื่อง | วิธีแก้ |
|---|---|---|
| B1 | ปุ่มซื้อที่กดไม่ได้ไม่บอกเหตุผล | `saleStatus`/`saleStatusText` (`src/features/shop/sale-status.ts`) การ์ดแสดงเหตุผล ("ยังไม่ถึงเวลาขาย (เปิด HH:MM)" ฯลฯ) และช่วงวันที่ขาย |
| B2 | ไม่มีขั้นยืนยันก่อนซื้อ | Dialog "ซื้อ {ชื่อ} {n} ชิ้น รวม {N} แต้ม?" ปุ่ม "ยืนยันการซื้อ" (กด Enter ในช่องจำนวนก็เปิด Dialog ไม่ซื้อทันที) |
| B3 | ซื้อไม่สำเร็จแล้วจำนวนกลับเป็น 1 | ช่องจำนวนเป็น controlled และแสดง error ของจำนวนใต้ช่อง |
| B4 | ฟอร์ม achievement ไม่ล็อกช่องที่แก้ไม่ได้ | `hasHistory` → ประเภท/กิจกรรม disabled + หมายเหตุ, ใต้ช่องแต้ม "การแก้แต้มมีผลกับรายการใหม่เท่านั้น", ซ่อนปุ่มลบ |
| B5 | ฟอร์มไอเทมเปลี่ยนประเภทของไอเทมที่ซื้อแล้วได้ | `hasPurchases` → ประเภท disabled + หมายเหตุ |
| B6 | เวลา 23:59:59 ถูกบันทึกกลับเป็น 23:59:00 | ช่องเวลาขาย `step={1}` และแสดงค่าเต็ม |
| B7 | ยกเลิกเช็กอินของผู้เล่นที่ปิดใช้งานไม่ได้ | admin ยกเลิกเช็กอินที่มีอยู่ได้ (เช็กอินใหม่ไม่ได้ พี่เลี้ยงทำไม่ได้) หน้าเช็กอินแสดงผู้เล่นที่ปิดใช้งานซึ่งยังมีเช็กอินพร้อมป้าย "(ปิดใช้งาน)" และปุ่มยกเลิกเฉพาะ admin |
| B8 | ย่อช่วงวันที่จนเช็กอินหลุดนอกช่วง | ปฏิเสธพร้อมบอกวันที่ที่มีเช็กอิน (สูงสุด 3 วัน) |
| B9 | ลบกิจกรรมที่มีแค่ achievement ได้ข้อความผิด | แยกข้อความ "กิจกรรมนี้มี achievement ผูกอยู่ …" |
| B10 | report แสดงทีมปัจจุบัน | ใช้ทีมจาก ledger (ทีมตอนเช็กอิน) ทั้งคอลัมน์และตัวกรอง หัวคอลัมน์ "ทีม (ตอนเช็กอิน)" |
| B11 | เช็กอินย้อนหลังไม่แสดงวันที่ที่กด | ถ้าวันที่กดต่างจากวันที่เช็กอิน แสดง "DD/MM/YYYY HH:MM" |
| B12 | ซ่อน/แสดง leaderboard ไม่มี toast | toast "ซ่อน Leaderboard แล้ว" / "เปิด Leaderboard แล้ว" |
| B13 | ชื่อรางวัลรายบุคคลซ้ำได้ | unique index `individual_awards_name_unique` (migration 0006) → "มีรางวัลชื่อนี้แล้ว" |
| B14 | ล็อกอินแล้วกลับหน้า Home เสมอ | `safeCallbackPath` (`src/lib/callback-path.ts`) กลับไปหน้าที่ขอไว้ เฉพาะ path ในเว็บเดียวกัน |
| B15 | screen reader อ่าน "Todo3" | จำนวนมีข้อความ sr-only "จำนวนการ์ด" และเว้นวรรค |
| B16 | ชื่อยาวในตารางไม่ตัดบรรทัด | `TableCell` ใช้ `whitespace-normal break-words` |

### พักไว้จาก review หมวด B

| # | เรื่อง |
|---|---|
| B-m1 | วันสุดท้ายของช่วงขาย ข้อความ "เปิดอีกครั้งพรุ่งนี้ HH:MM" ไม่จริง (พรุ่งนี้ไม่ขายแล้ว) |
| B-m2 | สถานะ `out_of_dates` แสดงช่วงวันที่ขายซ้ำสองที่ (ใน conditions และในเหตุผล) |
| B-m3 | ช่องจำนวนใน BuyForm ไม่มี `aria-describedby` / `aria-invalid` ผูกกับข้อความ error |
| B-m4 | `buyItemAction` คืน `values.quantity` แต่ BuyForm ใช้ state ของตัวเอง (ค่าที่คืนไม่ได้ใช้) |
| B-m5 | ซื้อสำเร็จแล้วช่องจำนวนไม่รีเซ็ตกลับเป็น 1 |
| B-m6 | B10 ไม่มี test กรณี fallback (กิจกรรมไม่มี achievement → ใช้ทีมปัจจุบัน) และถ้าข้อมูลโตควรเปลี่ยน subquery เป็น LATERAL join |
| B-m7 | test B7 ฝั่ง service ควรตรวจข้อความ error ด้วย ไม่ใช่แค่ประเภท |
| B-m8 | e2e ร้านค้าอาจ flaky ถ้ารันคร่อมเวลา 13:00:00 พอดี |
| B-m9 | `break-words` ไม่ช่วยคำยาวไม่มีช่องว่าง (เช่น URL) ถ้าต้องการใช้ `[overflow-wrap:anywhere]` |

## C. CSV import — แก้แล้ว 2026-12-01

plan: `docs/superpowers/plans/2026-12-01-backlog-c-csv.md` · test: `src/features/users/csv.test.ts`

| # | เรื่อง | วิธีแก้ |
|---|---|---|
| C1 | ตรวจ header แค่ช่องแรก | แถวแรกเป็นหัวตารางถ้าขึ้นต้นด้วย `name` หรือมีชื่อคอลัมน์ 2 ช่องขึ้นไป (ไม่นับช่องว่างท้ายแถว) แล้วต้องเรียงตรง `name, username, password[, code[, team]]` ไม่อย่างนั้น error แถว 1 · กันหัวตาราง `name,user,password` ถูกนำเข้าเป็นผู้ใช้รหัส `password` |
| C2 | parse ไม่ได้ไม่บอกแถว | เครื่องหมายคำพูดไม่ปิด → บรรทัดที่เริ่ม record นั้น (จาก `err.raw` + `err.lines`) · error อื่น → `err.lines` |
| C3 | ค่าหลายบรรทัดรายงานบรรทัดสุดท้าย | นับย้อนจาก `raw` ของ record · แปลง CRLF เป็น LF ก่อน parse (csv-parse นับ CRLF ในเครื่องหมายคำพูดเป็น 2 บรรทัด) |
| C4 | รหัสผ่านถูกตัดช่องว่าง | คง `trim: true` (ไม่ตัดช่องว่างในเครื่องหมายคำพูด) รหัสผ่านที่ตั้งใจมีช่องว่างหน้า/หลังต้องใส่ในเครื่องหมายคำพูด · ไม่ตัด trim ทิ้ง เพราะไฟล์พิมพ์เอง `a, user, pass` จะได้รหัสที่มีช่องว่างนำหน้าโดยไม่รู้ตัว |
| C5 | action ตรวจไฟล์ก่อนตรวจการล็อกอิน | ตรวจไฟล์ใน `runAction` หลัง `assertAdmin` (ไม่มี test ระดับ action เพราะต้อง mock session) |
| C6 | export CSV ต้องกัน formula injection | ยังไม่มี export — ทำตอนเพิ่ม export (ค่าที่ขึ้นต้นด้วย `=`, `+`, `-`, `@`) |

พักไว้: รหัสผ่านที่เป็นช่องว่างล้วน (ใส่ในเครื่องหมายคำพูด) ผ่านได้ทั้ง CSV และฟอร์ม — ถ้าจะกันให้เพิ่ม refine ใน `createUserSchema`

## D. ความถูกต้องในกรณีชนกันพร้อมกัน — แก้แล้ว 2026-12-01

plan: `docs/superpowers/plans/2026-12-01-backlog-d-concurrency.md` · test จำลองการชนแบบ deterministic ด้วย `src/test/race.ts` (ค้าง transaction หนึ่งไว้ รอจนอีก session ถูก block โดย pid นั้นจริง แล้วค่อย commit)

| # | เรื่อง | วิธีแก้ |
|---|---|---|
| D1 | แก้ประเภท/กิจกรรมของ achievement ชนกับเช็กอินหรือมอบรางวัล | `updateAchievement` lock แถว `FOR UPDATE` ก่อนเช็กประวัติแต้ม · เช็กอินและ `awardSpecial` อ่าน achievement ด้วย `FOR SHARE` (`awardSpecial` เช็กประเภทซ้ำ → "achievement นี้ถูกแก้ไขระหว่างทำรายการ กรุณาลองใหม่") |
| D2 | ผู้เล่นถูกปิดใช้งานระหว่างเช็กอิน → หารด้วยศูนย์ | re-check ผู้เล่นใน `toggleCheckIn` ใช้ `FOR SHARE` → รอการแก้ที่ค้างอยู่แล้วปฏิเสธ "ผู้ใช้นี้เช็กอินไม่ได้" |
| D3 | ซื้อพร้อมกับลบไอเทม → error ดิบ | `buyItem` ไม่เจอแถวหลัง lock → "ไม่พบไอเทม" |
| D4 | มอบรางวัลรายบุคคลพร้อมกับลบรางวัล → `23503` | แปลงเป็น "ไม่พบรางวัลหรือผู้เล่นที่เลือก อาจถูกลบไปแล้ว" |

แก้เพิ่มจาก review:
- `FOR SHARE` ของ D2 ทำให้ย้ายทีมผู้เล่น (`updateUser`) deadlock กับเช็กอินได้ → `updateUser` lock ทีมเดิม/ใหม่ `FOR UPDATE` ก่อนแก้ผู้ใช้ (ลำดับเดียวกันทุกที่: teams → users → activities → achievements)
- ย่อช่วงวันที่กิจกรรม (B8) ชนกับเช็กอินได้แบบเดียวกัน → `updateActivity` lock กิจกรรม `FOR UPDATE` · เช็กอินอ่านกิจกรรมด้วย `FOR SHARE` (ครอบกรณีปิด/ลบกิจกรรมระหว่างเช็กอินด้วย)

พักไว้ (โอกาสเกิดน้อยมาก):

| # | เรื่อง |
|---|---|
| D-m1 | `updateAchievement` ตรวจกิจกรรมที่จะผูกนอก transaction ถ้ากิจกรรมถูกลบพอดี → `23503` ดิบ และลำดับ error เปลี่ยน (กิจกรรมไม่มี มาก่อน มีประวัติแต้ม) |
| D-m2 | `grantIndividualAward` เช็กผู้เล่น active นอก transaction → ปิดใช้งานพร้อมกันยังมอบได้ (ควร `FOR SHARE` แถวผู้เล่น) |
| D-m3 | ไม่มี test D2 ลำดับกลับ (ปิดใช้งานรอเช็กอิน) |

## E. โค้ดและ test

| # | เรื่อง | มาจาก |
|---|---|---|
| E1 | `selectClass` อยู่ในไฟล์ฝั่ง client ของ `/admin/achievements` แต่หลายหน้าใช้ (รวมหน้า report) ควรย้ายไป `src/components/ui/` | slice 6 |
| E2 | `e.flatten()` ของ zod 4 deprecated ใน `toActionError` ควรเปลี่ยนเป็น `z.flattenError(e)` | slice 1 |
| E3 | warning "ESM syntax in a file loaded as CommonJS" ตอนรัน vitest (เปลี่ยนเป็น `vitest.config.mts` หรือใส่ `"type": "module"`) | slice 1 |
| E4 | NOTICE ของ Postgres และ log `CredentialsSignin` ของ Auth.js ปนใน output ของ test (ไม่ใช่ bug) | slice 1–2 |
| E5 | seed ใช้ `TEAM_COLORS.length / 2` แทนค่าคงที่ที่มีชื่อ (`HISTORY_TEAMS = 5`) | slice 2 |
| E6 | test ที่ยังหลวม: เช็กอินพร้อมกันตรวจแค่ "อย่างน้อย 6 แถว", test แย่งซื้อไม่ตรวจข้อความฝั่งที่แพ้, ไม่มี test `24:00`/`12:60`, ลำดับรายการกิจกรรม, `updatedAt` | slice 2–4 |
| E7 | test ที่ยังขาด: ผู้เล่นเปิด `/shop?team=` ทีมอื่น, พี่เลี้ยงเปิด `/reports/*` (e2e), ผู้เล่นใน test สิทธิ์ของ works, ทุก role เปิด `/kanban`, e2e ฝั่งสำเร็จของรางวัลรายบุคคล | slice 4–7 |
| E8 | e2e ซ่อน/แสดง leaderboard คืนค่าตอนจบเท่านั้น ควรย้ายไป `finally` | slice 5 |
| E9 | หลาย task เขียน e2e พร้อม UI ไม่มีหลักฐานว่า test เคย fail (slice 5 Task 6, slice 6 Task 5, slice 7 Task 2) | slice 5–7 |
