# Slice 4 — ร้านค้า + คำขอใช้ไอเทม + แจ้งเตือน Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ทีมซื้อไอเทม 3 ประเภท (Common ไม่จำกัด, Daily จำกัดต่อวันรวมทุกทีมและขายเฉพาะช่วงเวลา, Special มีสต็อกรวม) โดยหักแต้มผ่าน ledger ทีมขอใช้ไอเทมจากคลังได้ทีละชิ้น admin อนุมัติหรือปฏิเสธ (ปฏิเสธแล้วไอเทมคืนคลัง) และหน้า Home ของทีมแสดงแจ้งเตือนผลการตัดสินครั้งเดียว admin จัดการรายการไอเทมได้

**Architecture:** ใช้รูปแบบเดิม การซื้อทำใน transaction เดียวตามลำดับ lock ทีม → lock ไอเทม (daily/special) → ตรวจกติกาด้วยข้อมูลที่อ่านใหม่ใต้ lock → insert `purchases` → `postLedger` (kind `purchase`) → ลดสต็อก (special) คลังคำนวณจาก `purchases` และ `item_use_requests` ไม่มีตารางคลังแยก การตัดสินคำขอใช้ `UPDATE … WHERE status = 'requested'` กันการกดซ้ำ

**Tech Stack:** เหมือน slice 3 ไม่มี dependency ใหม่

**Spec:** `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (หัวข้อ 5 Concurrency, 6.5, 6.6, 7, 8, 9, 10, 11)

## Global Constraints

- ทำบน branch `main` **ห้าม commit, staging หรือเปลี่ยน branch**
- ไม่มี dependency ใหม่
- `service.ts`, `queries.ts` และไฟล์ใน `src/db/` ห้าม import จาก `next/*` หรือ `next-auth`
- ทุกหน้าเรียก `requireUser()` / `requireAdmin()` เอง และทุก Server Action ใช้ `runAction` และ validate ทุก argument ด้วย zod
- service ตรวจสิทธิ์เอง ข้อความ error ภาษาไทยผ่าน `DomainError` และอ่าน pg code ด้วย `pgCode`
- **การเปลี่ยนแต้มทุกครั้งผ่าน `postLedger` หลัง lock แถวทีม** คำนวณตัวเลขใน SQL ห้ามใช้ JS float กับค่าที่บันทึก
- ลำดับ lock ตายตัวคือ **ทีม → ไอเทม** (spec หัวข้อ 5)
- เวลาและวันที่คิดตาม `Asia/Bangkok` ผ่าน `@/lib/time` และ service ที่ขึ้นกับเวลารับ `opts.now`
- แสดงแต้มด้วย `formatPoints` ฟอร์มที่ส่งไม่ผ่านต้องคงค่าที่กรอกไว้ (รูปแบบ `withValues` + `key`) และ select ใช้ native `<select>` กับ `selectClass` เหมือนฟอร์ม achievement
- FK ทุกตัว `ON DELETE RESTRICT` UI ภาษาไทยอย่างเดียว ข้อมูล seed เป็นข้อมูลสมมติ ห้ามแก้ `legacy/`

## Review Focus

1. **สองทีมแย่งซื้อชิ้นสุดท้ายพร้อมกัน** (Special สต็อก 1 หรือ Daily เหลือ 1) → ได้ทีมเดียว อีกทีมได้ข้อความว่าหมด ไม่มีสต็อกติดลบหรือขายเกิน limit (test ใน Task 3)
2. **ซื้อแล้วแต้มไม่พอ** → ไม่มี purchase ไม่ลดสต็อก แต้มไม่เปลี่ยน (test ใน Task 3)
3. **Daily ข้ามวันตามเวลาไทย** ยอดขายของเมื่อวานต้องไม่นับรวมกับวันนี้ และช่วงเวลาขายใช้เวลา Bangkok (test ใน Task 3)
4. **ขอใช้ไอเทมเกินจำนวนในคลัง หรือ admin กดอนุมัติ/ปฏิเสธคำขอเดียวกันซ้ำหรือพร้อมกัน** → ถูกปฏิเสธ คลังไม่ติดลบ (test ใน Task 4)
5. **ผู้เล่นหรือพี่เลี้ยงส่ง `teamId` ของทีมอื่นเข้า action ซื้อ/ขอใช้** และ PO พยายามซื้อ → FORBIDDEN (test ใน Task 3, 4)

---

## File Structure

```
src/db/schema.ts                              (แก้) shopItemType, requestStatus, shopItems, purchases, itemUseRequests, purchase_id + CHECK
src/db/schema.int.test.ts                     (แก้)
drizzle/0003_*.sql
public/images/items/common.png, daily.png, special.png   (copy จาก legacy)
src/features/points/ledger.ts                 (แก้) LedgerRow.purchaseId
src/features/shop/schema.ts, schema.test.ts   zod: shopItemInputSchema
src/features/shop/items-service.ts, items-service.int.test.ts   admin CRUD ไอเทม
src/features/shop/service.ts, service.int.test.ts               buyItem, requestItemUse, decideItemUse, takeUnseenDecisions
src/features/shop/queries.ts, queries.int.test.ts               listShopForTeam, listInventory, listItemRequests
src/db/seed/data.ts, index.ts, seed.int.test.ts                 (แก้)
src/features/points/queries.int.test.ts       (แก้) ยอดหลังซื้อ
src/app/(app)/admin/shop/                     page.tsx, item-form.tsx, add-item-button.tsx, item-row-actions.tsx, actions.ts
src/app/(app)/admin/item-requests/            page.tsx, decision-buttons.tsx, actions.ts
src/app/(app)/shop/                           page.tsx, buy-form.tsx, use-button.tsx, actions.ts
src/app/(app)/page.tsx                        (แก้) แจ้งเตือน
src/lib/team-picker.ts                        pickViewTeam (ใช้ร่วม Home และ /shop)
src/components/app-shell.tsx                  (แก้) เมนู
e2e/shop.spec.ts, e2e/admin-shop.spec.ts, e2e/points.spec.ts (แก้)
```

---

### Task 1: Schema ร้านค้า

**Files:** Modify `src/db/schema.ts`, `src/db/schema.int.test.ts`, `src/features/points/ledger.ts` · Create `drizzle/0003_*.sql`

**Interfaces — Produces (`@/db/schema`):**
- `shopItemType = pgEnum("shop_item_type", ["common", "daily", "special"])`
- `requestStatus = pgEnum("request_status", ["requested", "approved", "rejected"])`
- `shopItems` (`shop_items`): `id`, `name` text not null, `description` text null, `type` not null, `price` integer not null, `imagePath` text not null, `stock` integer null, `dailyLimit` integer null, `saleStartTime` time null, `saleEndTime` time null, `saleStartDate` date(string) null, `saleEndDate` date(string) null, `isActive` boolean default true, `createdAt`, `updatedAt`
  - `CHECK shop_items_price_positive`: `price > 0`
  - `CHECK shop_items_stock_nonneg`: `stock IS NULL OR stock >= 0`
  - `CHECK shop_items_type_fields`: `(type = 'common' AND stock IS NULL AND daily_limit IS NULL AND sale_start_time IS NULL AND sale_end_time IS NULL AND sale_start_date IS NULL AND sale_end_date IS NULL) OR (type = 'daily' AND stock IS NULL AND daily_limit > 0 AND sale_start_time IS NOT NULL AND sale_end_time IS NOT NULL AND sale_start_time < sale_end_time AND (sale_start_date IS NULL OR sale_end_date IS NULL OR sale_start_date <= sale_end_date)) OR (type = 'special' AND stock IS NOT NULL AND daily_limit IS NULL AND sale_start_time IS NULL AND sale_end_time IS NULL AND sale_start_date IS NULL AND sale_end_date IS NULL)`
- `purchases`: `id`, `teamId` FK, `shopItemId` FK, `quantity` integer not null, `unitPrice` integer not null, `boughtBy` FK users, `boughtAt` timestamptz not null, `saleDate` date(string) not null · `CHECK purchases_quantity_positive` (`quantity > 0`) · index `(shop_item_id, sale_date)` และ `(team_id, shop_item_id)`
- `itemUseRequests` (`item_use_requests`): `id`, `teamId` FK, `shopItemId` FK, `status` requestStatus not null default `requested`, `requestedBy` FK, `requestedAt` timestamptz not null, `decidedBy` FK null, `decidedAt` timestamptz null, `rejectReason` text null, `seenAt` timestamptz null
  - `CHECK item_use_requests_decision`: `(status = 'requested' AND decided_by IS NULL AND decided_at IS NULL) OR (status <> 'requested' AND decided_by IS NOT NULL AND decided_at IS NOT NULL)`
  - index `(status, requested_at)` และ `(team_id, shop_item_id)`
- `pointTransactions` เพิ่ม `purchaseId` FK → purchases null และ**แทนที่** `point_transactions_refs` ด้วย: `(kind IN ('checkin','checkin_reversal') AND check_in_id IS NOT NULL AND achievement_id IS NOT NULL AND special_award_id IS NULL AND purchase_id IS NULL) OR (kind IN ('special_award','special_award_reversal') AND special_award_id IS NOT NULL AND achievement_id IS NOT NULL AND check_in_id IS NULL AND purchase_id IS NULL) OR (kind = 'purchase' AND purchase_id IS NOT NULL AND achievement_id IS NULL AND check_in_id IS NULL AND special_award_id IS NULL)`
- `LedgerRow` (`@/features/points/ledger`) เพิ่ม `purchaseId?: number` และ `postLedger` บันทึก `purchaseId ?? null`

- [ ] **Step 1: เพิ่ม test ที่ล้มก่อนใน `schema.int.test.ts`**

```ts
test("shop item fields must match its type", async () => {
  await expect(db.insert(shopItems).values({ name: "x", type: "special", price: 10, imagePath: "/i.png" })).rejects.toMatchObject(pgError(/shop_items_type_fields/));
  await expect(db.insert(shopItems).values({ name: "x", type: "common", price: 10, imagePath: "/i.png", stock: 3 })).rejects.toMatchObject(pgError(/shop_items_type_fields/));
  await expect(db.insert(shopItems).values({ name: "x", type: "daily", price: 10, imagePath: "/i.png", dailyLimit: 2, saleStartTime: "13:00:00", saleEndTime: "12:00:00" })).rejects.toMatchObject(pgError(/shop_items_type_fields/));
  await expect(db.insert(shopItems).values({ name: "x", type: "special", price: 10, imagePath: "/i.png", stock: -1 })).rejects.toMatchObject(pgError(/shop_items_stock_nonneg|shop_items_type_fields/));
  await expect(db.insert(shopItems).values({ name: "x", type: "daily", price: 10, imagePath: "/i.png", dailyLimit: 2, saleStartTime: "12:00:00", saleEndTime: "13:00:00" })).resolves.toBeDefined();
});
test("purchase ledger rows need purchase_id and no other refs", async () => {
  const t = await team();
  const [u] = await db.insert(users).values({ ...base, username: "sp", role: "player", teamId: t.id }).returning();
  const [item] = await db.insert(shopItems).values({ name: "x", type: "common", price: 10, imagePath: "/i.png" }).returning();
  const [p] = await db.insert(purchases).values({ teamId: t.id, shopItemId: item.id, quantity: 1, unitPrice: 10, boughtBy: u.id, boughtAt: new Date(), saleDate: "2026-11-29" }).returning();
  await expect(db.insert(pointTransactions).values({ teamId: t.id, kind: "purchase", amount: "-10", createdBy: u.id })).rejects.toMatchObject(pgError(/point_transactions_refs/));
  await expect(db.insert(pointTransactions).values({ teamId: t.id, kind: "purchase", amount: "-10", createdBy: u.id, purchaseId: p.id })).resolves.toBeDefined();
});
test("a decided request needs decided_by and decided_at", async () => {
  const t = await team();
  const [u] = await db.insert(users).values({ ...base, username: "rq", role: "player", teamId: t.id }).returning();
  const [item] = await db.insert(shopItems).values({ name: "x", type: "common", price: 10, imagePath: "/i.png" }).returning();
  await expect(db.insert(itemUseRequests).values({ teamId: t.id, shopItemId: item.id, requestedBy: u.id, requestedAt: new Date(), status: "approved" })).rejects.toMatchObject(pgError(/item_use_requests_decision/));
});
```

- [ ] **Step 2: รันให้ล้ม** `pnpm test:int src/db/schema.int.test.ts` → FAIL
- [ ] **Step 3: เขียน schema** แล้ว `pnpm db:generate && pnpm db:migrate` → `drizzle/0003_*.sql` ไฟล์เดียว (ต้องมี DROP และ ADD ของ `point_transactions_refs`)
- [ ] **Step 4: รันให้ผ่าน** `pnpm test:int` (ทั้งชุด เพราะ CHECK ใหม่กระทบ ledger เดิม)

---

### Task 2: Service จัดการไอเทม (admin)

**Files:** Create `src/features/shop/schema.ts`, `schema.test.ts`, `items-service.ts`, `items-service.int.test.ts` · Copy `legacy/assets/dist/img/item/{Common,Daliy,Special}.png` → `public/images/items/{common,daily,special}.png`

**Interfaces — Produces:**
- `ITEM_IMAGE: Record<"common" | "daily" | "special", string>` = `/images/items/{type}.png` (`imagePath` มาจาก type เสมอ ไม่รับจากฟอร์ม)
- `shopItemInputSchema` (zod) รับค่าจากฟอร์มเป็น string ได้:
  - `name` trim 1–200 ("กรุณากรอกชื่อไอเทม") · `description` trim ≤1000 ว่าง → null
  - `type` enum ("กรุณาเลือกประเภท") · `price` จำนวนเต็ม 1–100000 ("ราคาต้องเป็นจำนวนเต็ม 1–100000")
  - `stock` จำนวนเต็ม ≥ 0 ("สต็อกต้องเป็นจำนวนเต็มตั้งแต่ 0") · `dailyLimit` จำนวนเต็ม ≥ 1 ("จำนวนต่อวันต้องเป็นจำนวนเต็มตั้งแต่ 1")
  - `saleStartTime`, `saleEndTime` แบบ `HH:MM` หรือ `HH:MM:SS` normalize เป็น `HH:MM:SS` · `saleStartDate`, `saleEndDate` เป็นวันที่จริงหรือว่าง (ใช้ `isRealDate` จาก `@/features/activities/schema`)
  - ค่าว่างทุกช่องตัวเลข/เวลา/วันที่ → null
  - superRefine ตาม type (error ที่ path ของช่องนั้น):
    - special ต้องมี `stock` ("กรุณากรอกสต็อก")
    - daily ต้องมี `dailyLimit` ("กรุณากรอกจำนวนต่อวัน"), `saleStartTime`, `saleEndTime` ("กรุณากรอกช่วงเวลาขาย") และ `saleStartTime < saleEndTime` ("เวลาสิ้นสุดต้องหลังเวลาเริ่ม" ที่ `saleEndTime`) และ `saleStartDate <= saleEndDate` เมื่อมีทั้งคู่ ("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม" ที่ `saleEndDate`)
  - **transform สุดท้าย:** ช่องที่ไม่เกี่ยวกับ type ถูกตั้งเป็น null (เช่น common ส่ง stock มาก็ทิ้ง) แล้วเติม `imagePath = ITEM_IMAGE[type]`
- `type ShopItemRow = { id; name; description; type; price; imagePath; stock: number | null; dailyLimit: number | null; saleStartTime: string | null; saleEndTime: string | null; saleStartDate: string | null; saleEndDate: string | null; isActive: boolean }`
- `listShopItems(actor)` (admin) เรียง `type` (common, daily, special), `name`
- `createShopItem(actor, input: unknown): Promise<{ id }>` · `updateShopItem(actor, id, input: unknown)` (ไม่พบ → `NOT_FOUND "ไม่พบไอเทม"` ถ้าเปลี่ยน `type` ของไอเทมที่มีการซื้อแล้ว → `CONFLICT "เปลี่ยนประเภทของไอเทมที่มีการซื้อแล้วไม่ได้"`) · `setShopItemActive(actor, id, isActive: boolean)` (`typeof` ตรวจ) · `deleteShopItem(actor, id)` (`23503` → `CONFLICT "ไอเทมนี้มีการซื้อแล้ว ให้ปิดใช้งานแทนการลบ"`)

- [ ] **Step 1: เขียน unit test ที่ล้มก่อน `schema.test.ts`**

```ts
const common = { name: " ขนม ", description: "", type: "common", price: "50", stock: "9", dailyLimit: "", saleStartTime: "", saleEndTime: "", saleStartDate: "", saleEndDate: "" };
test("common drops irrelevant fields and gets its image", () => {
  expect(shopItemInputSchema.parse(common)).toEqual({ name: "ขนม", description: null, type: "common", price: 50, imagePath: "/images/items/common.png", stock: null, dailyLimit: null, saleStartTime: null, saleEndTime: null, saleStartDate: null, saleEndDate: null });
});
test("daily needs limit and a valid sale window", () => {
  const daily = { ...common, type: "daily", dailyLimit: "3", saleStartTime: "12:00", saleEndTime: "13:00" };
  expect(shopItemInputSchema.parse(daily)).toMatchObject({ dailyLimit: 3, saleStartTime: "12:00:00", saleEndTime: "13:00:00", imagePath: "/images/items/daily.png" });
  expect(z.flattenError(shopItemInputSchema.safeParse({ ...daily, dailyLimit: "" }).error!).fieldErrors.dailyLimit).toEqual(["กรุณากรอกจำนวนต่อวัน"]);
  expect(z.flattenError(shopItemInputSchema.safeParse({ ...daily, saleEndTime: "11:00" }).error!).fieldErrors.saleEndTime).toEqual(["เวลาสิ้นสุดต้องหลังเวลาเริ่ม"]);
  expect(z.flattenError(shopItemInputSchema.safeParse({ ...daily, saleStartDate: "2026-12-05", saleEndDate: "2026-12-01" }).error!).fieldErrors.saleEndDate).toEqual(["วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม"]);
});
test("special needs stock (0 allowed)", () => {
  expect(shopItemInputSchema.parse({ ...common, type: "special", stock: "0" })).toMatchObject({ stock: 0 });
  expect(z.flattenError(shopItemInputSchema.safeParse({ ...common, type: "special", stock: "" }).error!).fieldErrors.stock).toEqual(["กรุณากรอกสต็อก"]);
});
test("price must be a whole number 1–100000", () => {
  for (const price of ["0", "1.5", "", "100001"]) expect(shopItemInputSchema.safeParse({ ...common, price }).success).toBe(false);
});
```

- [ ] **Step 2: เขียน integration test ที่ล้มก่อน `items-service.int.test.ts`** (resetDemo; admin = `demo-scrummaster`, mentor = `demo-mentor`)
  - non-admin ได้ FORBIDDEN ทั้ง list/create/update/setActive/delete
  - admin สร้าง daily แล้ว list เห็นค่า normalize, update ราคาได้, setActive(false) ได้, setActive("false") → VALIDATION
  - ไอเทมที่มี purchase (insert purchase ตรงใน test): delete → CONFLICT ข้อความตาม Interfaces และ update เปลี่ยน type → CONFLICT แต่ update ราคาได้
  - ไอเทมที่ไม่มี purchase ลบได้ และ id ที่ไม่มี → NOT_FOUND
- [ ] **Step 3: รันให้ล้ม** · **Step 4: Implement** · **Step 5: รันให้ผ่าน** `pnpm test && pnpm test:int`

---

### Task 3: การซื้อไอเทม และรายการร้านค้า

**Files:** Create `src/features/shop/service.ts` (เริ่มด้วย `buyItem`), `src/features/shop/queries.ts` (`listShopForTeam`), `service.int.test.ts`, `queries.int.test.ts`

**Interfaces — Produces:**
- `buyItem(actor, input: unknown, opts?: { now?: Date; db?: Db | Tx }): Promise<{ purchaseId: number; balance: string }>`
  - input `{ teamId, shopItemId, quantity }` (zod รับ string ตัวเลข, `quantity` จำนวนเต็ม 1–100 "จำนวนต้องเป็นจำนวนเต็ม 1–100")
  - ลำดับ (ก่อน transaction): validate → ทีมไม่มี → `VALIDATION "ไม่พบทีมที่เลือก"` → `canActOnTeam(actor, teamId)` ไม่ผ่าน → `FORBIDDEN "คุณไม่มีสิทธิ์ซื้อให้ทีมนี้"` → ไอเทมไม่มี → `NOT_FOUND "ไม่พบไอเทม"`
  - transaction: lock ทีม → ถ้า daily/special lock แถวไอเทม (`FOR UPDATE`) → อ่านไอเทมใหม่ แล้วตรวจกติกา:
    - `isActive = false` → `VALIDATION "ไอเทมนี้ปิดการขายแล้ว"`
    - daily: `today = bangkokDate(now)` ถ้ามีช่วงวันที่และ today อยู่นอกช่วง → `VALIDATION "ไอเทมนี้ไม่อยู่ในช่วงวันที่ขาย"` ถ้า `bangkokTime(now)` อยู่นอก `[saleStartTime, saleEndTime]` (รวมปลาย) → `VALIDATION "ไอเทมนี้ขายเฉพาะ HH:MM–HH:MM"` ยอดขายวันนี้ = `SUM(quantity)` ของ purchases ที่ `shop_item_id` นี้และ `sale_date = today` ถ้า `ขายแล้ว + quantity > dailyLimit` → `CONFLICT "ไอเทมนี้วันนี้เหลือ N ชิ้น"` (N = `dailyLimit − ขายแล้ว` ถ้า N = 0 ใช้ `"ไอเทมนี้วันนี้ขายหมดแล้ว"`)
    - special: ถ้า `stock < quantity` → `CONFLICT "ไอเทมนี้เหลือ N ชิ้น"` (N = 0 → `"ไอเทมนี้หมดแล้ว"`)
  - insert purchase (`unitPrice = price`, `boughtAt = now`, `saleDate = today`) → `postLedger` แถว `{ kind: "purchase", amount: sql\`-(${price}::numeric * ${quantity})\`, purchaseId }` ข้อความ `"แต้มไม่พอ"` → special: `UPDATE shop_items SET stock = stock - quantity`
- `type ShopItemView = { id; name; description; type; price; imagePath; stock: number | null; dailyLimit: number | null; soldToday: number; saleStartTime: string | null; saleEndTime: string | null; onSale: boolean; owned: number }`
- `listShopForTeam(teamId: number, now: Date): Promise<ShopItemView[]>` → ไอเทมที่ `isActive` เรียงเหมือน `listShopItems`
  - `onSale` = common: true · daily: อยู่ในช่วงวันที่และเวลา และ `soldToday < dailyLimit` · special: `stock > 0`
  - `owned` = คลังของทีม (สูตรใน Task 4: `SUM(quantity) − จำนวนคำขอ requested/approved`) จะเติมใน Task 4 ก่อนหน้านั้นให้เป็น `SUM(quantity)` ของทีม

- [ ] **Step 1: เขียน integration test ที่ล้มก่อน `service.int.test.ts`** ใน `beforeEach`: `resetDemo` แล้วสร้างไอเทมของ test เอง (`common` ราคา 10, `daily` ราคา 5 limit 2 ขาย 12:00–13:00, `special` ราคา 20 stock 1) และใช้ทีม 9 ที่มอบแต้มให้ 100 ด้วย `awardSpecial` (achievement special ที่สร้างใน test) actor: admin, `mentor9` (ทีม 9), `mentor0`, `demo-po`, player `p9-1`

```ts
const at = (bkk: string) => new Date(`${bkk}+07:00`);
test("common purchase deducts price × quantity through the ledger", async () => {
  expect(await buyItem(mentor9, { teamId: team9, shopItemId: common, quantity: 3 }, { now: at("2026-11-29T10:00:00") })).toMatchObject({ balance: "70.0000" });
  await assertLedgerConsistent(db);
});
test("player and mentor buy only for own team; product owner cannot buy", async () => {
  const now = at("2026-11-29T10:00:00");
  await expect(buyItem(mentor0, { teamId: team9, shopItemId: common, quantity: 1 }, { now })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(buyItem(po, { teamId: team9, shopItemId: common, quantity: 1 }, { now })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(buyItem(player9, { teamId: team9, shopItemId: common, quantity: 1 }, { now })).resolves.toBeDefined();
});
test("not enough points: nothing is written", async () => {
  await expect(buyItem(admin, { teamId: team9, shopItemId: common, quantity: 11 }, { now: at("2026-11-29T10:00:00") })).rejects.toMatchObject({ code: "CONFLICT", message: "แต้มไม่พอ" });
  expect(await db.$count(purchases, eq(purchases.teamId, team9))).toBe(0);
  expect(await bal9()).toBe("100.0000");
});
test("special stock decreases and cannot oversell", async () => {
  const now = at("2026-11-29T10:00:00");
  await buyItem(admin, { teamId: team9, shopItemId: special, quantity: 1 }, { now });
  expect((await db.query.shopItems.findFirst({ where: eq(shopItems.id, special) }))!.stock).toBe(0);
  await expect(buyItem(admin, { teamId: team9, shopItemId: special, quantity: 1 }, { now })).rejects.toMatchObject({ code: "CONFLICT", message: "ไอเทมนี้หมดแล้ว" });
});
test("two teams racing for the last special item: exactly one wins", async () => {
  // ให้ทีม 8 มีแต้มด้วย awardSpecial ใน test แล้วซื้อพร้อมกัน
  const now = at("2026-11-29T10:00:00");
  const r = await Promise.allSettled([
    buyItem(admin, { teamId: team9, shopItemId: special, quantity: 1 }, { now }),
    buyItem(admin, { teamId: team8, shopItemId: special, quantity: 1 }, { now }),
  ]);
  expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect((await db.query.shopItems.findFirst({ where: eq(shopItems.id, special) }))!.stock).toBe(0);
  await assertLedgerConsistent(db);
});
test("daily sells only inside the Bangkok window and up to the limit across all teams", async () => {
  await expect(buyItem(admin, { teamId: team9, shopItemId: daily, quantity: 1 }, { now: at("2026-11-29T11:59:59") })).rejects.toMatchObject({ code: "VALIDATION", message: "ไอเทมนี้ขายเฉพาะ 12:00–13:00" });
  const noon = at("2026-11-29T12:30:00");
  await buyItem(admin, { teamId: team9, shopItemId: daily, quantity: 1 }, { now: noon });
  await expect(buyItem(admin, { teamId: team8, shopItemId: daily, quantity: 2 }, { now: noon })).rejects.toMatchObject({ code: "CONFLICT", message: "ไอเทมนี้วันนี้เหลือ 1 ชิ้น" });
  await buyItem(admin, { teamId: team8, shopItemId: daily, quantity: 1 }, { now: noon });
  await expect(buyItem(admin, { teamId: team9, shopItemId: daily, quantity: 1 }, { now: noon })).rejects.toMatchObject({ message: "ไอเทมนี้วันนี้ขายหมดแล้ว" });
  // วันใหม่ตามเวลาไทย: ยอดรีเซ็ต
  await expect(buyItem(admin, { teamId: team9, shopItemId: daily, quantity: 2 }, { now: at("2026-11-30T12:00:00") })).resolves.toBeDefined();
});
test("racing for the last daily unit: exactly one wins", async () => { /* daily limit 1 ใน test นี้ ซื้อพร้อมกันสองทีม เหมือน special */ });
test("inactive item cannot be bought", async () => { /* setShopItemActive(false) แล้ว buy → VALIDATION "ไอเทมนี้ปิดการขายแล้ว" */ });
test("unknown team, unknown item, bad quantity", async () => { /* VALIDATION ไม่พบทีมที่เลือก · NOT_FOUND ไม่พบไอเทม · quantity 0 → ZodError */ });
```

> test ที่เขียนเป็นคอมเมนต์ให้เขียนเต็มตามที่อธิบาย สองทีมในการแย่งซื้อต้องมีแต้มพอ

- [ ] **Step 2: เขียน test ที่ล้มก่อน `queries.int.test.ts`**: `listShopForTeam` คืนเฉพาะไอเทม active, daily นอกเวลา `onSale = false`, daily ที่ขายครบ limit วันนี้ `onSale = false` แต่พรุ่งนี้ `true`, special stock 0 `onSale = false`, `soldToday` ถูก, `owned` ของทีมเท่ากับจำนวนที่ซื้อ
- [ ] **Step 3: รันให้ล้ม** · **Step 4: Implement** · **Step 5: รันให้ผ่าน** `pnpm test:int` (รัน 2 รอบ)

---

### Task 4: คลัง คำขอใช้ และการตัดสิน

**Files:** Modify `src/features/shop/service.ts`, `queries.ts`, และ test ทั้งสองไฟล์

**Interfaces — Produces:**
- `requestItemUse(actor, input: unknown, opts?: { now?: Date; db?: Db | Tx }): Promise<{ id: number }>` input `{ teamId, shopItemId }`
  - ทีมไม่มี → VALIDATION "ไม่พบทีมที่เลือก" · `canActOnTeam` ไม่ผ่าน → `FORBIDDEN "คุณไม่มีสิทธิ์ขอใช้ไอเทมของทีมนี้"` · ไอเทมไม่มี → NOT_FOUND "ไม่พบไอเทม"
  - transaction: lock ทีม → คลัง = `SUM(purchases.quantity)` − `COUNT(item_use_requests WHERE status IN ('requested','approved'))` ของทีมและไอเทม ถ้า ≤ 0 → `CONFLICT "ไม่มีไอเทมนี้ในคลัง"` → insert (`requestedAt = now`) ไอเทมที่ปิดการขายแล้วยังขอใช้ได้
- `decideItemUse(actor, id: number, input: unknown, opts?: { now?: Date; db?: Db | Tx }): Promise<void>` input `{ decision: "approved" | "rejected", reason?: string }` (reason trim ≤ 500 ว่าง → null ใช้เฉพาะ rejected)
  - `assertAdmin` → `UPDATE item_use_requests SET status, decided_by, decided_at = now, reject_reason WHERE id = $1 AND status = 'requested' RETURNING id` ถ้าไม่มีแถว: ถ้าคำขอมีอยู่ → `CONFLICT "คำขอนี้ถูกตัดสินแล้ว"` ไม่มี → `NOT_FOUND "ไม่พบคำขอ"`
- `type Decision = { id; itemName: string; status: "approved" | "rejected"; rejectReason: string | null; decidedAt: Date }`
- `takeUnseenDecisions(actor: Actor, teamId: number, opts?: { now?: Date }): Promise<Decision[]>` → ถ้า actor เป็น player/mentor ของทีมนั้น: `UPDATE … SET seen_at = now WHERE team_id = $1 AND status <> 'requested' AND seen_at IS NULL RETURNING …` (เรียง `decidedAt` ใหม่สุดก่อน) ถ้าไม่ใช่สมาชิกทีม คืน `[]` และไม่เขียนอะไร (admin/PO ที่ดูทีมอื่นต้องไม่ทำให้ทีมพลาดแจ้งเตือน)
- `type InventoryRow = { shopItemId; name; type; imagePath; owned: number; pending: number }` (`owned` = คลังตามสูตรด้านบน, `pending` = จำนวนคำขอ `requested`)
- `listInventory(teamId): Promise<InventoryRow[]>` เฉพาะไอเทมที่ `owned > 0` หรือ `pending > 0` เรียงตามชื่อ
- `listShopForTeam` ใช้สูตรคลังเดียวกันสำหรับ `owned` (แยก SQL ของสูตรคลังเป็นฟังก์ชันเดียวใน `queries.ts` แล้วใช้ทั้งสองที่และใน `requestItemUse`)
- `type ItemRequestRow = { id; teamName; itemName; requestedByName; requestedAt: Date; status; decidedByName: string | null; decidedAt: Date | null; rejectReason: string | null }`
- `listItemRequests(actor): Promise<{ pending: ItemRequestRow[]; history: ItemRequestRow[] }>` (admin) pending เรียงเก่าสุดก่อน history เรียง `decidedAt` ใหม่สุดก่อน จำกัด 100 แถว

- [ ] **Step 1: เพิ่ม test ที่ล้มก่อน** (ต่อจาก setup ของ Task 3: ทีม 9 ซื้อ common 2 ชิ้นใน `beforeEach` ของ describe นี้)
  - ขอใช้ได้ 2 ครั้ง ครั้งที่ 3 → CONFLICT "ไม่มีไอเทมนี้ในคลัง"
  - ปฏิเสธ 1 คำขอ → ขอใช้ได้อีก 1 ครั้ง (คืนคลัง)
  - อนุมัติแล้วอนุมัติซ้ำ → CONFLICT "คำขอนี้ถูกตัดสินแล้ว" · ปฏิเสธคำขอที่อนุมัติแล้ว → CONFLICT · id ไม่มี → NOT_FOUND
  - admin สองคนกดตัดสินคำขอเดียวกันพร้อมกัน (`Promise.allSettled` อนุมัติ+ปฏิเสธ) → สำเร็จ 1 รายการ
  - ขอใช้พร้อมกัน 3 คำขอเมื่อคลังมี 2 → สำเร็จ 2
  - mentor0 ขอใช้ของทีม 9 → FORBIDDEN · PO ขอใช้ → FORBIDDEN · mentor ตัดสิน → FORBIDDEN
  - `takeUnseenDecisions(player9, team9)` หลังอนุมัติ 1 ปฏิเสธ 1 (มีเหตุผล) คืน 2 รายการพร้อม `rejectReason` และเรียกซ้ำคืน `[]` · `takeUnseenDecisions(admin, team9)` คืน `[]` และไม่ตั้ง `seen_at`
  - `listInventory` แสดง `owned`/`pending` ถูกต้อง · `listItemRequests` แยก pending/history และ non-admin → FORBIDDEN
- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm test:int` (2 รอบ)

---

### Task 5: Seed ร้านค้า

**Files:** Modify `src/db/seed/data.ts`, `index.ts`, `seed.int.test.ts`, `src/features/points/queries.int.test.ts`

ไอเทม (`DEMO_SHOP_ITEMS` ใน `data.ts`):

| name | type | price | อื่นๆ | description |
|---|---|---|---|---|
| `บัตรผ่านด่วน` | common | 30 | – | `ข้ามคิวกิจกรรมได้ 1 ครั้ง` |
| `ขนมว่างประจำทีม` | common | 50 | – | `ขนมสำหรับทั้งทีม 1 รอบ` |
| `สิทธิ์เลือกงานก่อน` | daily | 80 | limit 3, ขาย `00:00:00`–`23:59:59` | `เลือกหัวข้องานก่อนทีมอื่น` |
| `ตั๋วเลื่อนส่งงาน` | daily | 120 | limit 2, ขาย `12:00:00`–`13:00:00` | `เลื่อนส่งงานได้ 1 วัน` |
| `ไอเทมลับ` | special | 300 | stock 2 | `ไอเทมลับจากผู้จัดค่าย` |
| `คำใบ้พิเศษ` | special | 150 | stock 5 | `คำใบ้สำหรับภารกิจพิเศษ` |

ประวัติ (หลังรางวัลพิเศษเดิม ผ่าน service ด้วย `{ db, now }` และ actor admin):
- ทีม 0 ซื้อ `บัตรผ่านด่วน` 2 ชิ้น → ขอใช้ 2 ครั้ง → อนุมัติคำขอแรก (ยังไม่ `seen`) และคำขอที่สองค้าง
- ทีม 2 ซื้อ `คำใบ้พิเศษ` 1 ชิ้น → ขอใช้ 1 ครั้ง (ค้าง)

ยอดที่คาดหวัง: ทีม 0 = 260 − 60 = `200.0000` (แต้มสะสมยัง `260.0000`) · ทีม 2 = 250.0001 − 150 = `100.0001` · สต็อก `คำใบ้พิเศษ` = 4

- [ ] **Step 1: แก้ test ให้ล้มก่อน**: seed test คาดยอดใหม่ (`["200.0000","60.0000","100.0001","75.0000","60.0000",…0]`), 6 ไอเทม, 3 คำขอ (1 approved, 2 requested), `assertLedgerConsistent` · `points/queries.int.test.ts`: ทีม 0 `getTeamPoints` = `{ balance: "200.0000", earned: "260.0000" }` และหลังเพิกถอนรางวัลของทีม 0 = `{ balance: "0.0000", earned: "60.0000" }`
- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm test:int` แล้ว `DEMO_RESET=true pnpm demo:reset`

---

### Task 6: หน้า `/admin/shop` และ `/admin/item-requests`

**Files:** Create `src/app/(app)/admin/shop/{page.tsx, item-form.tsx, add-item-button.tsx, item-row-actions.tsx, actions.ts}`, `src/app/(app)/admin/item-requests/{page.tsx, decision-buttons.tsx, actions.ts}`, `e2e/admin-shop.spec.ts` · Modify `src/components/app-shell.tsx` (admin: "จัดการร้านค้า" → `/admin/shop`, "คำขอใช้ไอเทม" → `/admin/item-requests`)

**Actions** (ผ่าน `runAction`, zod ทุก argument): `createShopItemAction(prev, formData)`, `updateShopItemAction(id, prev, formData)`, `setShopItemActiveAction(id, isActive)`, `deleteShopItemAction(id)` → revalidate `/admin/shop`, `/shop` · `decideItemUseAction(id, decision, reason)` (`decision` enum, `reason` string ≤500 หรือ null) → revalidate `/admin/item-requests`, `/shop`, `/`

UI `/admin/shop`: `<h1>` "จัดการร้านค้า" · ตาราง ชื่อ, ประเภท (Badge "ทั่วไป"/"รายวัน"/"พิเศษ"), ราคา, เงื่อนไข (daily: `วันละ N ชิ้น · HH:MM–HH:MM` และช่วงวันที่ถ้ามี · special: `สต็อก N` · common: "–"), สถานะ ("เปิดขาย"/"ปิดขาย"), action ("แก้ไข", "ปิดใช้งาน"/"เปิดใช้งาน", "ลบ" + "ยืนยันการลบ") · ปุ่ม "เพิ่มไอเทม" เปิด Dialog ช่อง "ชื่อไอเทม", "รายละเอียด", "ประเภท" (select ทั่วไป/รายวัน/พิเศษ), "ราคา", และช่องตาม type ที่เลือก (แสดงเฉพาะที่เกี่ยว): "สต็อก" (special), "จำนวนต่อวัน", "เวลาเริ่มขาย", "เวลาสิ้นสุดขาย", "วันที่เริ่มขาย", "วันที่สิ้นสุดขาย" (daily) และปุ่ม "บันทึก"

UI `/admin/item-requests`: `<h1>` "คำขอใช้ไอเทม" · `<h2>` "รออนุมัติ" ตาราง วันที่ขอ, ทีม, ไอเทม, ผู้ขอ, action ("อนุมัติ" และ "ปฏิเสธ" ที่เปิด Dialog มีช่อง "เหตุผล (ไม่บังคับ)" และปุ่ม "ยืนยันการปฏิเสธ") ไม่มีรายการ → "ไม่มีคำขอที่รออนุมัติ" · `<h2>` "ประวัติ" ตาราง วันที่ตัดสิน, ทีม, ไอเทม, ผล (Badge "อนุมัติ"/"ปฏิเสธ"), ผู้ตัดสิน, เหตุผล วันที่แสดง `DD/MM/YYYY HH:MM` เวลา Bangkok

- [ ] **Step 1: เขียน E2E ที่ล้มก่อน `e2e/admin-shop.spec.ts`**: admin สร้างไอเทม special ("ไอเทม E2E", ราคา 10, สต็อก 3) แล้วเห็นแถวมี "สต็อก 3" · ลบ `บัตรผ่านด่วน` → เห็น "ไอเทมนี้มีการซื้อแล้ว ให้ปิดใช้งานแทนการลบ" · หน้าคำขอ: ปฏิเสธคำขอของ "มกุล 2" พร้อมเหตุผล "ทดสอบ" แล้วแถวย้ายไปประวัติพร้อม Badge "ปฏิเสธ" · mentor เปิด `/admin/shop` และ `/admin/item-requests` ได้ 404
- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm lint && pnpm typecheck && pnpm test:e2e`

---

### Task 7: หน้า `/shop` และแจ้งเตือนบน Home

**Files:** Create `src/lib/team-picker.ts`, `src/app/(app)/shop/{page.tsx, buy-form.tsx, use-button.tsx, actions.ts}`, `e2e/shop.spec.ts` · Modify `src/app/(app)/page.tsx`, `src/components/app-shell.tsx` (ทุก role: "ร้านค้า" → `/shop` ต่อจาก "เช็กอิน"), `e2e/points.spec.ts`

**Interfaces — Produces:**
- `pickViewTeam(user: Actor, teams: Team[], teamParam: string | undefined): Team | null` (`src/lib/team-picker.ts`) ย้ายตรรกะ `pickTeam` จาก Home มา (player/mentor = ทีมตัวเองเสมอ, admin/PO = `?team=` หรือทีมแรก) และให้ Home ใช้ฟังก์ชันนี้
- actions: `buyItemAction(teamId: number, shopItemId: number, prev, formData)` (อ่าน `quantity` จาก form) → revalidate `/shop`, `/` · `requestItemUseAction(teamId: number, shopItemId: number)` → revalidate `/shop`, `/admin/item-requests`

UI `/shop` (`searchParams.team`):
- `requireUser()` ทีม = `pickViewTeam` ถ้าไม่มี → "คุณยังไม่มีทีม" ต้องผ่าน `canViewTeamPrivate` · admin/PO มีแถบเลือกทีมแบบ Home · `canAct = canActOnTeam(user, team.id)`
- `<h1>` "ร้านค้า" และบรรทัด "ยอดคงเหลือของทีม {ชื่อทีม}: {formatPoints}" (`aria-label="ยอดคงเหลือ"` บนตัวเลข)
- grid การ์ดไอเทม `<article aria-label={ชื่อไอเทม}>`: รูป (`object-contain`), ชื่อ, Badge ประเภท, รายละเอียด, "{ราคา} แต้ม", เงื่อนไข (daily: `วันนี้เหลือ X/N · ขาย HH:MM–HH:MM` · special: `เหลือ N ชิ้น`), ช่อง "จำนวน" (`type="number"` min 1 ค่าเริ่ม 1) และปุ่ม "ซื้อ" (เฉพาะเมื่อ `canAct` disabled เมื่อ `!onSale`) ซื้อสำเร็จ toast "ซื้อ {ชื่อ} แล้ว"
- `<h2>` "คลังของทีม" ตาราง ไอเทม, มีอยู่, รออนุมัติ และปุ่ม "ขอใช้" (เมื่อ `canAct` และ `owned > 0`) toast "ส่งคำขอใช้แล้ว" ว่าง → "ยังไม่มีไอเทมในคลัง"

Home: เมื่อแสดงทีม ให้เรียก `takeUnseenDecisions(user, team.id)` แล้วถ้ามี แสดง `<section aria-label="การแจ้งเตือน">` ด้านบนส่วนแต้ม รายการละบรรทัด: approved → "{ไอเทม} ได้รับการอนุมัติแล้ว" · rejected → "{ไอเทม} ถูกปฏิเสธ" ตามด้วย ": {เหตุผล}" ถ้ามี

`e2e/points.spec.ts`: แก้ตัวเลขตาม seed ใหม่ ทีม 0 ยอดคงเหลือ `200` แต้มสะสม `260` เช็กอินแล้ว `220` ยกเลิกแล้ว `200`

- [ ] **Step 1: เขียน E2E ที่ล้มก่อน `e2e/shop.spec.ts`**

```ts
test("player buys a common item and requests to use it", async ({ page }) => {
  await login(page, "demo-player");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "ร้านค้า", exact: true }).click();
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("200");
  const card = page.getByRole("article", { name: "ขนมว่างประจำทีม" });
  await card.getByRole("button", { name: "ซื้อ" }).click();
  await expect(page.getByLabel("ยอดคงเหลือ")).toHaveText("150");
  const row = page.getByRole("row", { name: /ขนมว่างประจำทีม/ });
  await row.getByRole("button", { name: "ขอใช้" }).click();
  await expect(row).toContainText("1"); // รออนุมัติ 1
});
test("product owner sees the shop read-only", async ({ page }) => {
  await login(page, "demo-po");
  await expect(page).toHaveURL("/");
  await page.goto("/shop");
  await expect(page.getByRole("heading", { name: "ร้านค้า" })).toBeVisible();
  await expect(page.getByRole("button", { name: "ซื้อ" })).toHaveCount(0);
});
test("approval shows once on the team's Home", async ({ page, browser }) => {
  await login(page, "demo-scrummaster");
  await expect(page).toHaveURL("/");
  await page.goto("/admin/item-requests");
  await page.getByRole("row", { name: /มกุล 0.*บัตรผ่านด่วน/ }).first().getByRole("button", { name: "อนุมัติ" }).click();
  const p2 = await browser.newPage();
  await login(p2, "demo-mentor");
  await expect(p2.getByRole("region", { name: "การแจ้งเตือน" })).toContainText("บัตรผ่านด่วน ได้รับการอนุมัติแล้ว");
  await p2.reload();
  await expect(p2.getByRole("region", { name: "การแจ้งเตือน" })).toHaveCount(0);
});
```

> spec อื่นอาจล็อกอิน `demo-player`/`demo-mentor` ก่อนแล้วทำให้แจ้งเตือนจาก seed ถูกอ่านไปแล้ว test สุดท้ายจึงสร้างการอนุมัติใหม่เอง ถ้าคำขอค้างของทีม 0 ถูกตัดสินไปก่อนใน spec อื่น ให้ test นี้ซื้อ+ขอใช้ใหม่ก่อน (ผ่าน UI ของ demo-player) แล้วจึงอนุมัติ

- [ ] **Step 2: รันให้ล้ม** · **Step 3: Implement** · **Step 4: รันให้ผ่าน** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e`

---

### Task 8: เอกสาร

**Files:** Modify `AGENTS.md` (Plan line เพิ่ม plan ของ slice 4 · Project Structure ให้ตรงกับไฟล์จริง) และ `docs/handoff.md` (ขั้นตอนถัดไป: slice 4 เสร็จ ถัดไปคือ slice 5 Leaderboard + รางวัลรายบุคคล)

- [ ] แก้เฉพาะส่วนที่ระบุ ส่วนอื่นต้องเหมือนเดิมทุกตัวอักษร
