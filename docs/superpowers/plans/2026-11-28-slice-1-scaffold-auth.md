# Slice 1 — Scaffold + Auth / RBAC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** สร้างแอป Next.js ที่ root ของ repo พร้อม PostgreSQL, ล็อกอินด้วย username/password, ตรวจสิทธิ์ตาม role, หน้า `/admin/users` แบบพื้นฐาน, หน้าสมาชิกทีม, seed ข้อมูลสมมติ และระบบ test (unit, integration, E2E, CI) ที่ slice ถัดไปใช้ต่อได้

**Architecture:** Server Actions + ชั้น domain แยก (`src/features/<feature>/service.ts`) ตาม design doc หัวข้อ 5 โดย service รับ `actor` และตรวจสิทธิ์เอง เพื่อให้ integration test ครอบคลุมสิทธิ์ได้โดยไม่ต้องรัน Next.js ส่วน Server Action มีหน้าที่แค่ดึงผู้ใช้ปัจจุบัน → validate ด้วย zod → เรียก service → แปลง error เป็นผลลัพธ์ของฟอร์ม

**Tech Stack:** Next.js (App Router, latest stable), TypeScript, Tailwind + shadcn/ui, Auth.js v5 (Credentials, JWT), Drizzle ORM + drizzle-kit, `postgres` (postgres-js), `bcryptjs`, `zod`, Vitest, Playwright, Docker compose (PostgreSQL 17), pnpm

**Spec:** `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (อ่านหัวข้อ 3, 5, 6.1, 7, 8, 10, 11 ก่อนเริ่ม)

## Global Constraints

- Repo เป็น public ห้าม commit ข้อมูลจริง ใช้ชื่อสมมติเท่านั้น
- Dependency ที่อนุมัติแล้ว: `next`, `react`, `drizzle-orm`, `drizzle-kit`, `next-auth` v5, Tailwind, shadcn/ui (รวม dependency ที่ `shadcn` CLI ติดตั้งให้), `zod`, `postgres`, `bcryptjs`, `vitest`, `@playwright/test` ตัวอื่นทั้งหมดต้องขออนุมัติก่อน (ดูข้อ `tsx` ด้านล่าง)
- **`tsx` (devDependency) อนุมัติแล้ว (2026-11-28)** ใช้รันสคริปต์ TypeScript (`demo:reset`) ที่ import ผ่าน alias `@/`
- `service.ts` และไฟล์ใน `src/db/` ห้าม import จาก `next/*` หรือ `next-auth`
- ทุก mutation ตรวจสิทธิ์ที่ฝั่ง server ใน service
- UI ภาษาไทยอย่างเดียว ข้อความ error ที่ผู้ใช้เห็นเป็นภาษาไทย
- Timezone ของเกม `Asia/Bangkok`
- FK ทุกตัว `ON DELETE RESTRICT`
- role enum ตรงตัว: `player`, `mentor`, `product_owner`, `scrum_master`, `administrator` ("admin" = `scrum_master` หรือ `administrator`)
- รหัสผ่านบัญชี demo และผู้ใช้ seed ทุกคน: `demo1234`
- Git: **slice นี้เจ้าของโปรเจกต์สั่งว่าไม่ต้อง commit (2026-11-28) ให้ข้ามทุกขั้น Commit** commit เฉพาะเมื่อเจ้าของโปรเจกต์สั่งให้ commit เท่านั้น (ตาม `AGENTS.md`) ถ้าไม่ได้สั่ง ให้ข้ามขั้น Commit แต่สรุปไฟล์และข้อความ commit ที่แนะนำไว้ ห้ามใส่ trailer `Co-Authored-By` หรือ attribution ของ AI ทุกชนิด ห้าม `git push`
- ห้ามแก้ไฟล์ใน `legacy/`
- อย่าแตะการแก้ไขที่ยังไม่ commit ของเจ้าของโปรเจกต์ (`AGENTS.md`, `docs/superpowers/`) นอกจากที่ task สั่ง

## Review Focus

1. **admin ล็อกตัวเองออก** ปิดใช้งาน ลบ หรือเปลี่ยน role ของบัญชีตัวเอง → ต้องถูกปฏิเสธ (test ใน Task 7)
2. **ผู้ใช้ถูกปิดใช้งานระหว่างที่ session ยังอยู่** JWT ยังไม่หมดอายุ → `loadActiveUser` ต้องคืน `null` และทุกหน้าที่ต้องล็อกอินต้อง redirect ไป `/login` (test ใน Task 4)
3. **username ต่างกันแค่ตัวพิมพ์หรือช่องว่าง** (`" Demo-Player "` กับ `demo-player`) → ต้อง normalize (trim + lowercase) ทั้งตอนสร้างและตอนล็อกอิน และนับว่าซ้ำ (test ใน Task 4 และ Task 7)
4. **เปลี่ยน role แล้วทีมไม่สอดคล้อง** เช่น mentor → product_owner แต่ยังมี `team_id` → validation ต้องปฏิเสธก่อนถึง DB และ `CHECK` ใน DB เป็นด่านสุดท้าย (test ใน Task 2 และ Task 7)
5. **รัน `demo:reset` ผิด DB หรือลืมตั้ง flag** → ต้อง throw ก่อนส่ง query ใดๆ (test ใน Task 5)

---

## File Structure

```
docker-compose.yml                 Postgres 17 สำหรับ dev / test / e2e
docker/postgres/init.sql           สร้าง DB scrumification_test, scrumification_e2e
.env.example                       ตัวแปรทั้งหมด (ค่าสำหรับ local)
drizzle.config.ts                  ใช้ DIRECT_URL
drizzle/                           migration ที่ generate
vitest.config.ts                   projects: unit, integration
playwright.config.ts
tests/integration-setup.ts         globalSetup: migrate DB test
scripts/demo-reset.ts              CLI ของ demo:reset
src/
  db/schema.ts                     teams, users, enum user_role
  db/client.ts                     db (postgres-js, prepare: false), type Db, Tx
  db/reset.ts                      truncateAll(db)
  db/seed/data.ts                  ทีม, สี, ชื่อสมมติ, บัญชี demo
  db/seed/index.ts                 seedDemo(db), resetDemo(db, env)
  lib/errors.ts                    DomainError
  lib/permissions.ts               Actor, isAdmin, canActOnTeam, canViewTeamPrivate, assertAdmin
  lib/password.ts                  hashPassword, verifyPassword
  lib/username.ts                  normalizeUsername
  lib/session.ts                   getCurrentUser, requireUser, requireAdmin (ใช้ next)
  lib/action-result.ts             ActionResult, toActionError
  auth.config.ts                   config ที่ไม่แตะ DB (ใช้ใน proxy)
  auth.ts                          NextAuth + Credentials
  proxy.ts                         (หรือ middleware.ts ถ้า Next < 16)
  features/auth/service.ts         verifyCredentials, loadActiveUser
  features/users/schema.ts         zod: createUserSchema, updateUserSchema
  features/users/service.ts        listUsers, createUser, updateUser, setUserActive, deleteUser
  features/teams/queries.ts        listTeams, getTeamWithMembers
  components/app-shell.tsx         layout + เมนูตาม role
  app/layout.tsx                   font ไทย, Toaster
  app/api/auth/[...nextauth]/route.ts
  app/(auth)/login/page.tsx, login-form.tsx, actions.ts
  app/(app)/layout.tsx             requireUser + AppShell
  app/(app)/page.tsx               Home ชั่วคราว
  app/(app)/teams/[id]/page.tsx
  app/(app)/admin/layout.tsx       requireAdmin
  app/(app)/admin/users/page.tsx, user-form.tsx, actions.ts
public/images/teams/cluster0.png … cluster9.png
e2e/global-setup.ts, e2e/auth.spec.ts, e2e/admin-users.spec.ts
.github/workflows/ci.yml
```

---

### Task 1: Scaffold Next.js ที่ root

**Files:**
- Create: ไฟล์จาก `create-next-app` (`package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `src/app/*`, `public/`), `components.json` และ `src/components/ui/*` จาก shadcn
- Modify: `.gitignore` (เพิ่ม `test-results/`, `playwright-report/`, `blob-report/`, `playwright/.cache/`)

**Interfaces:**
- Produces: alias `@/*` → `./src/*`, scripts `dev`, `build`, `start`, `lint`, `typecheck`

- [ ] **Step 1: สร้างโปรเจกต์ใน scratch dir แล้วย้ายเข้ามา** (root มี `legacy/`, `docs/`, `AGENTS.md`, `LICENSE` ซึ่ง `create-next-app` อาจปฏิเสธ)

```bash
pnpm create next-app@latest /tmp/scrum-scaffold --ts --eslint --tailwind --app --src-dir --import-alias "@/*" --use-pnpm --no-turbopack-prompt --yes
```
copy ทุกไฟล์ยกเว้น `.git`, `README.md`, `.gitignore` และ `node_modules` เข้า root จากนั้นรัน `pnpm install` ที่ root ถ้า flag ใดไม่มีใน version ปัจจุบัน ให้ตอบ prompt ให้ได้ผลแบบเดียวกัน (TypeScript, ESLint, Tailwind, App Router, `src/`, alias `@/*`)

- [ ] **Step 2: เพิ่ม script `"typecheck": "tsc --noEmit"` ใน `package.json` และตั้ง `"packageManager"` ตาม pnpm ที่ใช้**

- [ ] **Step 3: init shadcn และเพิ่ม component ที่ slice นี้ใช้**

```bash
pnpm dlx shadcn@latest init
pnpm dlx shadcn@latest add button input label card table select dialog badge sonner dropdown-menu alert
```

- [ ] **Step 4: แก้ `src/app/layout.tsx`** ใช้ `lang="th"`, font `IBM_Plex_Sans_Thai` (weights 400, 600, subsets `thai`, `latin`) จาก `next/font/google`, `<Toaster />` จาก sonner และ metadata title `Scrumification`

- [ ] **Step 5: ตรวจ build**

Run: `pnpm lint && pnpm typecheck && pnpm build`
Expected: ทั้งสามคำสั่งจบด้วย exit code 0

- [ ] **Step 6: Commit** (เฉพาะเมื่อได้รับคำสั่ง)

```bash
git add -A -- . ':!docs' ':!AGENTS.md'
git commit -m "chore: scaffold Next.js app with Tailwind and shadcn/ui"
```

---

### Task 2: Database, schema และ test harness

**Files:**
- Create: `docker-compose.yml`, `docker/postgres/init.sql`, `.env.example`, `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/db/reset.ts`, `vitest.config.ts`, `tests/integration-setup.ts`, `src/db/schema.int.test.ts`, `drizzle/*` (generate)
- Modify: `package.json` (scripts + deps)

**Interfaces:**
- Produces:
  - `db: PostgresJsDatabase<typeof schema>` และ `type Db = typeof db`, `type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0]` จาก `@/db/client`
  - `teams`, `users`, `userRole` (pgEnum), `type Role = (typeof userRole.enumValues)[number]` จาก `@/db/schema`
  - `truncateAll(db: Db): Promise<void>` จาก `@/db/reset` ล้างทุกตารางใน schema `public` ด้วย `TRUNCATE ... RESTART IDENTITY CASCADE` (อ่านรายชื่อตารางจาก `pg_tables` ไม่ hard-code)
  - scripts: `db:up` (`docker compose up -d`), `db:generate` (`drizzle-kit generate`), `db:migrate` (`drizzle-kit migrate`), `test` (`vitest run --project unit`), `test:int` (`vitest run --project integration`)

- [ ] **Step 1: ติดตั้ง dependency**

```bash
pnpm add drizzle-orm postgres zod bcryptjs
pnpm add -D drizzle-kit vitest
```

- [ ] **Step 2: สร้าง `docker-compose.yml`** service `db` image `postgres:17`, `POSTGRES_PASSWORD=postgres`, `POSTGRES_DB=scrumification`, port `54329:5432` (เลี่ยงชน Postgres ที่อาจมีในเครื่อง), volume ชื่อ `pgdata`, mount `docker/postgres/init.sql` ไปที่ `/docker-entrypoint-initdb.d/` โดย `init.sql` มี `CREATE DATABASE scrumification_test; CREATE DATABASE scrumification_e2e;`

- [ ] **Step 3: สร้าง `.env.example`** แล้ว copy เป็น `.env` (`.env` ถูก ignore อยู่แล้ว)

```dotenv
DATABASE_URL=postgres://postgres:postgres@localhost:54329/scrumification
DIRECT_URL=postgres://postgres:postgres@localhost:54329/scrumification
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:54329/scrumification_test
E2E_DATABASE_URL=postgres://postgres:postgres@localhost:54329/scrumification_e2e
AUTH_SECRET=change-me-generate-with-npx-auth-secret
AUTH_TRUST_HOST=true
```

- [ ] **Step 4: เขียน `src/db/schema.ts`** ตาม design doc หัวข้อ 8 เฉพาะตาราง `teams` และ `users` (ตารางอื่นเพิ่มใน slice ถัดไป)
  - `teams`: `id` identity, `name` text not null unique, `displayOrder` integer not null unique, `color` text not null, `imagePath` text not null, `pointBalance` `numeric(12,4)` not null default `'0'` + `CHECK (point_balance >= 0)`, `createdAt` timestamptz default now
  - `users`: `id` identity, `name` text not null, `username` text not null unique, `passwordHash` text not null, `role` `userRole` not null, `teamId` integer FK → teams (`onDelete: "restrict"`) null, `position` text null, `isActive` boolean not null default true, `isProtected` boolean not null default false, `createdAt`, `updatedAt` timestamptz default now
  - `CHECK users_role_team`: `(role = 'mentor' AND team_id IS NOT NULL) OR role = 'player' OR (role IN ('product_owner','scrum_master','administrator') AND team_id IS NULL)`
  - index `users(team_id)`

- [ ] **Step 5: เขียน `drizzle.config.ts`** (`dialect: "postgresql"`, `schema: "./src/db/schema.ts"`, `out: "./drizzle"`, `dbCredentials.url: process.env.DIRECT_URL`) โดยโหลด `.env` ด้วย `process.loadEnvFile()` ภายใน try/catch (ไม่มีไฟล์ใน CI ก็ไม่ error) และ `src/db/client.ts` (`postgres(process.env.DATABASE_URL!, { prepare: false })` เก็บ instance ไว้ใน `globalThis` ระหว่าง dev เพื่อกัน connection รั่วตอน hot reload)

- [ ] **Step 6: เขียน `vitest.config.ts`**
  - `resolve.alias`: `{ "@": path.resolve(__dirname, "src") }`
  - โหลด `.env` ด้วย `process.loadEnvFile()` แบบ try/catch
  - `test.projects`:
    - `unit`: `include: ["src/**/*.test.ts"]`, `exclude: ["src/**/*.int.test.ts"]`, environment `node`
    - `integration`: `include: ["src/**/*.int.test.ts"]`, `globalSetup: ["tests/integration-setup.ts"]`, `fileParallelism: false`, `env: { DATABASE_URL: process.env.TEST_DATABASE_URL }`
  - `tests/integration-setup.ts` รัน `migrate(drizzle(postgres(TEST_DATABASE_URL, { max: 1 })), { migrationsFolder: "drizzle" })` จาก `drizzle-orm/postgres-js/migrator` แล้วปิด connection

- [ ] **Step 7: Generate migration และเปิด DB**

Run: `pnpm db:up && pnpm db:generate && pnpm db:migrate`
Expected: มีไฟล์ SQL ใน `drizzle/` และ migrate สำเร็จ

- [ ] **Step 8: เขียน integration test ที่ล้มก่อน `src/db/schema.int.test.ts`**

```ts
beforeEach(() => truncateAll(db));

async function team() {
  const [t] = await db.insert(teams).values({ name: "มกุล 0", displayOrder: 0, color: "#e11d48", imagePath: "/images/teams/cluster0.png" }).returning();
  return t;
}
const base = { name: "ทดสอบ", passwordHash: "x" };

test("mentor without team violates users_role_team", async () => {
  await expect(db.insert(users).values({ ...base, username: "m1", role: "mentor" })).rejects.toThrow(/users_role_team/);
});
test("product_owner with team violates users_role_team", async () => {
  const t = await team();
  await expect(db.insert(users).values({ ...base, username: "po1", role: "product_owner", teamId: t.id })).rejects.toThrow(/users_role_team/);
});
test("player may have no team", async () => {
  await expect(db.insert(users).values({ ...base, username: "p1", role: "player" })).resolves.toBeDefined();
});
test("username is unique", async () => {
  await db.insert(users).values({ ...base, username: "dup", role: "player" });
  await expect(db.insert(users).values({ ...base, username: "dup", role: "player" })).rejects.toThrow();
});
test("team point_balance cannot be negative", async () => {
  await expect(db.insert(teams).values({ name: "x", displayOrder: 1, color: "#000", imagePath: "/x.png", pointBalance: "-1" })).rejects.toThrow(/check/i);
});
test("thai text round-trips", async () => {
  const [u] = await db.insert(users).values({ ...base, name: "สมหญิง ใจดี", username: "th", role: "player" }).returning();
  expect(u.name).toBe("สมหญิง ใจดี");
});
```
ถ้า Step 4 ทำถูกแล้ว test จะผ่านทันที ให้ตรวจว่ามันล้มจริงได้ โดยลบ CHECK ชั่วคราวแล้วรันอีกรอบ จากนั้นคืนค่า

- [ ] **Step 9: รัน test**

Run: `pnpm test:int`
Expected: 6 passed

- [ ] **Step 10: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `feat(db): add Postgres dev setup, teams/users schema and integration test harness`

---

### Task 3: Errors, permissions และ password helpers

**Files:**
- Create: `src/lib/errors.ts`, `src/lib/permissions.ts`, `src/lib/permissions.test.ts`, `src/lib/password.ts`, `src/lib/password.test.ts`, `src/lib/username.ts`, `src/lib/username.test.ts`, `src/lib/action-result.ts`

**Interfaces:**
- Consumes: `Role` จาก `@/db/schema`
- Produces:
  - `class DomainError extends Error { constructor(public code: "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "PROTECTED", message: string) }` (message เป็นภาษาไทย)
  - `type Actor = { id: number; role: Role; teamId: number | null }`
  - `isAdmin(actor: Actor): boolean`
  - `canActOnTeam(actor: Actor, teamId: number): boolean` ใช้กับการเช็กอิน ซื้อ และขอใช้ไอเทม: admin → true, player/mentor → `actor.teamId === teamId`, อื่นๆ → false
  - `canViewTeamPrivate(actor: Actor, teamId: number): boolean` ใช้กับยอดคงเหลือ คลัง และ achievement: admin หรือ product_owner → true, player/mentor → ทีมตัวเอง
  - `canViewReports(actor: Actor): boolean` admin หรือ product_owner
  - `assertAdmin(actor: Actor): void` ถ้าไม่ใช่ admin ให้ throw `DomainError("FORBIDDEN", "คุณไม่มีสิทธิ์ทำรายการนี้")`
  - `hashPassword(plain: string): Promise<string>` (bcryptjs, cost 10) และ `verifyPassword(plain: string, hash: string): Promise<boolean>`
  - `normalizeUsername(raw: string): string` (trim + lowercase)
  - `type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> }` และ `toActionError(e: unknown): ActionResult<never>` (DomainError → `error: e.message`, ZodError → `fieldErrors`, อื่นๆ → log แล้วคืน "เกิดข้อผิดพลาด กรุณาลองใหม่")

- [ ] **Step 1: เขียน unit test ที่ล้มก่อน**

```ts
// permissions.test.ts
const a = (role: Role, teamId: number | null = null): Actor => ({ id: 1, role, teamId });
test.each([
  ["scrum_master", null, 5, true], ["administrator", null, 5, true],
  ["mentor", 5, 5, true], ["mentor", 4, 5, false],
  ["player", 5, 5, true], ["player", null, 5, false],
  ["product_owner", null, 5, false],
] as const)("canActOnTeam(%s team %s → %s) = %s", (role, own, target, expected) => {
  expect(canActOnTeam(a(role, own), target)).toBe(expected);
});
test("product_owner can view any team privately but player only own", () => {
  expect(canViewTeamPrivate(a("product_owner"), 3)).toBe(true);
  expect(canViewTeamPrivate(a("player", 2), 3)).toBe(false);
  expect(canViewTeamPrivate(a("player", 3), 3)).toBe(true);
});
test("reports: admin and product_owner only", () => {
  expect(canViewReports(a("product_owner"))).toBe(true);
  expect(canViewReports(a("mentor", 1))).toBe(false);
});
test("assertAdmin throws FORBIDDEN for mentor", () => {
  expect(() => assertAdmin(a("mentor", 1))).toThrow(expect.objectContaining({ code: "FORBIDDEN" }));
});

// password.test.ts
test("hash verifies and rejects wrong password", async () => {
  const h = await hashPassword("demo1234");
  expect(h).toMatch(/^\$2[aby]\$10\$/);
  expect(await verifyPassword("demo1234", h)).toBe(true);
  expect(await verifyPassword("wrong", h)).toBe(false);
});
test("verifies legacy $2y$ hashes", async () => {
  const h = (await hashPassword("abc")).replace(/^\$2[ab]\$/, "$2y$");
  expect(await verifyPassword("abc", h)).toBe(true);
});

// username.test.ts
test("normalizes case and whitespace", () => {
  expect(normalizeUsername("  Demo-Player ")).toBe("demo-player");
});
```

- [ ] **Step 2: รันให้ล้ม**

Run: `pnpm test`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement ไฟล์ตาม Interfaces**

- [ ] **Step 4: รันให้ผ่าน**

Run: `pnpm test`
Expected: all passed

- [ ] **Step 5: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `feat(auth): add role permission helpers, password hashing and domain errors`

---

### Task 4: Auth service

**Files:**
- Create: `src/features/auth/service.ts`, `src/features/auth/service.int.test.ts`

**Interfaces:**
- Consumes: `db`, `users`, `verifyPassword`, `normalizeUsername`, `Actor`
- Produces:
  - `type CurrentUser = Actor & { name: string; username: string; isProtected: boolean }`
  - `verifyCredentials(username: string, password: string): Promise<CurrentUser | null>` normalize username ก่อนค้น และคืน `null` ถ้าไม่พบ รหัสผิด หรือ `isActive = false` (ข้อความ error ไม่บอกว่าผิดที่ส่วนไหน)
  - `loadActiveUser(id: number): Promise<CurrentUser | null>` คืน `null` ถ้าไม่พบหรือถูกปิดใช้งาน

- [ ] **Step 1: เขียน integration test ที่ล้มก่อน**

```ts
beforeEach(() => truncateAll(db));
async function mkUser(over: Partial<typeof users.$inferInsert> = {}) {
  const [u] = await db.insert(users).values({ name: "ผู้ทดสอบ", username: "tester", passwordHash: await hashPassword("demo1234"), role: "player", ...over }).returning();
  return u;
}
test("valid credentials return the user", async () => {
  const u = await mkUser();
  expect(await verifyCredentials("tester", "demo1234")).toMatchObject({ id: u.id, role: "player", teamId: null });
});
test("username is matched case-insensitively with trimming", async () => {
  await mkUser();
  expect(await verifyCredentials("  TESTER ", "demo1234")).not.toBeNull();
});
test("wrong password returns null", async () => {
  await mkUser();
  expect(await verifyCredentials("tester", "nope")).toBeNull();
});
test("inactive user cannot log in", async () => {
  await mkUser({ isActive: false });
  expect(await verifyCredentials("tester", "demo1234")).toBeNull();
});
test("loadActiveUser returns null after deactivation", async () => {
  const u = await mkUser();
  expect(await loadActiveUser(u.id)).not.toBeNull();
  await db.update(users).set({ isActive: false }).where(eq(users.id, u.id));
  expect(await loadActiveUser(u.id)).toBeNull();
});
```

- [ ] **Step 2: รันให้ล้ม** Run: `pnpm test:int` Expected: FAIL (module not found)

- [ ] **Step 3: Implement ตาม Interfaces**

- [ ] **Step 4: รันให้ผ่าน** Run: `pnpm test:int` Expected: all passed

- [ ] **Step 5: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `feat(auth): verify credentials and load active users`

---

### Task 5: Seed ข้อมูลสมมติ และ `demo:reset`

**Files:**
- Create: `src/db/seed/data.ts`, `src/db/seed/index.ts`, `src/db/seed/seed.int.test.ts`, `scripts/demo-reset.ts`, `public/images/teams/cluster0.png` … `cluster9.png` (copy จาก `legacy/assets/dist/img/cluster/`)
- Modify: `package.json` (devDep `tsx`, script `"demo:reset": "tsx scripts/demo-reset.ts"`)

**Interfaces:**
- Consumes: `db`, `Db`, `truncateAll`, `teams`, `users`, `hashPassword`
- Produces:
  - `DEMO_PASSWORD = "demo1234"` และ `DEMO_ACCOUNTS` (readonly array ของ `{ username, name, role, teamDisplayOrder: number | null, position: string | null }`) จาก `@/db/seed/data`
  - `seedDemo(db: Db): Promise<void>` ทำงานบน DB ที่ว่างแล้ว slice ถัดไปจะเพิ่มข้อมูลในฟังก์ชันนี้
  - `resetDemo(db: Db, env: { DEMO_RESET?: string }): Promise<void>` ถ้า `env.DEMO_RESET !== "true"` ให้ throw `Error("Refusing to reset: set DEMO_RESET=true")` **ก่อน query ใดๆ** จากนั้น `truncateAll` → `seedDemo` ภายใน transaction เดียว
  - `scripts/demo-reset.ts` เรียก `resetDemo(db, process.env)`, log จำนวนทีมและผู้ใช้ แล้วปิด connection (`process.exitCode = 1` ถ้า error) โหลด `.env` ด้วย `process.loadEnvFile()` แบบ try/catch

ข้อมูล seed (ค่าตายตัว ไม่สุ่ม เพื่อให้ demo ออกมาเหมือนเดิมทุกครั้ง):
- 10 ทีม: `name` = `มกุล 0` … `มกุล 9`, `displayOrder` 0–9, `imagePath` = `/images/teams/cluster{n}.png`, `color` ตามลำดับ: `#e11d48`, `#ea580c`, `#ca8a04`, `#16a34a`, `#0d9488`, `#0284c7`, `#4f46e5`, `#9333ea`, `#c026d3`, `#475569`
- ผู้เล่นทีมที่ n มี `4 + (n % 3)` คน (4–6 คน) username `p{n}-{i}` (i เริ่มที่ 1) ชื่อสมมติภาษาไทยจากรายชื่อ `FIRST_NAMES` และ `LAST_NAMES` ใน `data.ts` (อย่างละประมาณ 20 ชื่อ) เลือกด้วย index แบบตายตัว และคนแรกของทุกทีมมี `position: "ประธานมกุล"`
- พี่เลี้ยง 1 คนต่อทีม username `mentor{n}` ชื่อ "พี่เลี้ยงมกุล {n}"
- บัญชี demo (`isProtected: true`):
  - `demo-player`: player ทีม 0, ชื่อ "ผู้เล่นตัวอย่าง"
  - `demo-mentor`: mentor ทีม 0, ชื่อ "พี่เลี้ยงตัวอย่าง"
  - `demo-po`: product_owner, ชื่อ "Product Owner ตัวอย่าง"
  - `demo-scrummaster`: scrum_master, ชื่อ "ScrumMaster ตัวอย่าง"
- ทุกบัญชีใช้ `DEMO_PASSWORD` และ hash ครั้งเดียวแล้วใช้ hash เดียวกันทั้งหมด (bcrypt ช้า)

- [ ] **Step 1: copy รูปทีม**

```bash
mkdir -p public/images/teams && cp legacy/assets/dist/img/cluster/cluster*.png public/images/teams/
```

- [ ] **Step 2: เขียน integration test ที่ล้มก่อน**

```ts
test("refuses without DEMO_RESET=true and touches nothing", async () => {
  await truncateAll(db);
  await db.insert(teams).values({ name: "keep", displayOrder: 99, color: "#000", imagePath: "/x.png" });
  await expect(resetDemo(db, {})).rejects.toThrow("Refusing to reset: set DEMO_RESET=true");
  await expect(resetDemo(db, { DEMO_RESET: "1" })).rejects.toThrow();
  expect(await db.$count(teams)).toBe(1);
});
test("seeds 10 teams, players, mentors and protected demo accounts", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  expect(await db.$count(teams)).toBe(10);
  expect(await db.$count(users, eq(users.role, "mentor"))).toBe(11); // 10 + demo-mentor
  const demo = await db.select().from(users).where(like(users.username, "demo-%"));
  expect(demo).toHaveLength(4);
  expect(demo.every((u) => u.isProtected)).toBe(true);
  expect(await db.$count(users, eq(users.isProtected, true))).toBe(4);
});
test("demo accounts can log in with demo1234", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  for (const username of ["demo-player", "demo-mentor", "demo-po", "demo-scrummaster"]) {
    expect(await verifyCredentials(username, "demo1234")).not.toBeNull();
  }
});
test("reset is repeatable", async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  await resetDemo(db, { DEMO_RESET: "true" });
  expect(await db.$count(teams)).toBe(10);
});
```

- [ ] **Step 3: รันให้ล้ม** Run: `pnpm test:int` Expected: FAIL (module not found)

- [ ] **Step 4: Implement `data.ts`, `index.ts`, `scripts/demo-reset.ts` และติดตั้ง `pnpm add -D tsx`**

- [ ] **Step 5: รันให้ผ่าน** Run: `pnpm test:int` Expected: all passed

- [ ] **Step 6: ลองบน DB dev**

Run: `pnpm demo:reset` → Expected: exit code 1 พร้อมข้อความ "Refusing to reset"
Run: `DEMO_RESET=true pnpm demo:reset` → Expected: log 10 ทีมและจำนวนผู้ใช้

- [ ] **Step 7: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `feat(db): seed fictional teams, players and protected demo accounts with guarded demo:reset`

---

### Task 6: Auth.js, หน้า login และ app shell + Playwright

**Files:**
- Create: `src/auth.config.ts`, `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/proxy.ts` (ถ้า Next < 16 ใช้ `src/middleware.ts`), `src/lib/session.ts`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/login/login-form.tsx`, `src/app/(auth)/login/actions.ts`, `src/components/app-shell.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/page.tsx`, `src/app/(app)/admin/layout.tsx`, `src/app/(app)/admin/page.tsx`, `playwright.config.ts`, `e2e/global-setup.ts`, `e2e/auth.spec.ts`
- Delete: `src/app/page.tsx` ของ scaffold (ย้ายไปอยู่ใต้ `(app)`)
- Modify: `package.json` (`next-auth`, `@playwright/test`, script `"test:e2e": "playwright test"`)

**Interfaces:**
- Consumes: `verifyCredentials`, `loadActiveUser`, `CurrentUser`, `isAdmin`, `resetDemo`
- Produces:
  - `auth`, `signIn`, `signOut`, `handlers` จาก `@/auth`
  - `getCurrentUser(): Promise<CurrentUser | null>` อ่าน `session.user.id` จาก `auth()` แล้วเรียก `loadActiveUser` (ห่อด้วย React `cache()`)
  - `requireUser(): Promise<CurrentUser>` ถ้าไม่มีผู้ใช้ → `redirect("/login")`
  - `requireAdmin(): Promise<CurrentUser>` ถ้าไม่ใช่ admin → `notFound()`
  - `<AppShell user={CurrentUser}>` เมนู: หน้าหลัก (`/`), ทีมของฉัน (`/teams/{teamId}` เมื่อมีทีม), จัดการผู้ใช้ (`/admin/users` เฉพาะ admin) และปุ่มออกจากระบบ (ฟอร์มเรียก `logoutAction`) slice ถัดไปจะเพิ่มเมนูที่นี่

รายละเอียด:
- `auth.config.ts`: `pages.signIn = "/login"`, `session.strategy = "jwt"`, callback `jwt` เก็บ `token.sub = String(user.id)`, callback `session` ใส่ `session.user.id = token.sub`, callback `authorized` คืน `!!auth` สำหรับทุก path ยกเว้น `/login` และ `/api/auth/*` ไฟล์นี้ห้าม import DB หรือ bcrypt
- `auth.ts`: `NextAuth({ ...authConfig, providers: [Credentials({ credentials: { username: {}, password: {} }, authorize: (c) => verifyCredentials(String(c.username ?? ""), String(c.password ?? "")) })] })` ให้คืน object ที่มี `id: String(user.id)`
- `proxy.ts`: `export const { auth: proxy } = NextAuth(authConfig)` (ใช้ `authConfig` ที่ไม่แตะ DB ถ้าเป็น `middleware.ts` ให้ export ชื่อ `middleware`) และ `config.matcher` ยกเว้น `_next`, `images`, `favicon.ico`
- `loginAction(prev, formData)`: เรียก `signIn("credentials", { username, password, redirectTo: "/" })` ถ้าเป็น `AuthError` ให้คืน `{ ok: false, error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" }` ส่วน redirect error ให้ rethrow
- หน้า login: ฟอร์ม label "ชื่อผู้ใช้" กับ "รหัสผ่าน" ปุ่ม "เข้าสู่ระบบ" และแสดง error ใน `<Alert>`
- `(app)/page.tsx` (Home ชั่วคราว): หัวข้อ "สวัสดี {name}", บรรทัด "บทบาท: {ชื่อ role}" ใช้ชื่อ role ภาษาไทย (player=ผู้เล่น, mentor=พี่เลี้ยง, product_owner=Product Owner, scrum_master=ScrumMaster, administrator=Administrator) + ลิงก์ทีม
- `(app)/admin/page.tsx`: redirect ไป `/admin/users`
- `playwright.config.ts`:
  - `webServer.command`: `pnpm build && pnpm start -p 3100`
  - `webServer.env`: `{ DATABASE_URL: E2E_DATABASE_URL, AUTH_SECRET, AUTH_TRUST_HOST: "true" }`
  - `use.baseURL`: `http://localhost:3100`
  - `globalSetup`: `e2e/global-setup.ts`
  - `workers: 1`, project chromium
- `e2e/global-setup.ts`: migrate DB e2e (แบบเดียวกับ `tests/integration-setup.ts`) แล้วเรียก `resetDemo(db, { DEMO_RESET: "true" })` โดยตั้ง `process.env.DATABASE_URL = E2E_DATABASE_URL` ก่อน import `@/db/client` (ใช้ dynamic import)

- [ ] **Step 1: ติดตั้ง**

```bash
pnpm add next-auth@beta   # ใช้ v5 stable แทน ถ้าตอนนั้นออกแล้ว
pnpm add -D @playwright/test && pnpm exec playwright install chromium
```

- [ ] **Step 2: เขียน E2E ที่ล้มก่อน `e2e/auth.spec.ts`**

```ts
async function login(page: Page, username: string, password = "demo1234") {
  await page.goto("/login");
  await page.getByLabel("ชื่อผู้ใช้").fill(username);
  await page.getByLabel("รหัสผ่าน").fill(password);
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
}
test("unauthenticated visit redirects to login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});
for (const [username, roleLabel] of [["demo-player", "ผู้เล่น"], ["demo-mentor", "พี่เลี้ยง"], ["demo-po", "Product Owner"], ["demo-scrummaster", "ScrumMaster"]]) {
  test(`${username} logs in and sees role`, async ({ page }) => {
    await login(page, username);
    await expect(page.getByText(`บทบาท: ${roleLabel}`)).toBeVisible();
  });
}
test("wrong password shows thai error", async ({ page }) => {
  await login(page, "demo-player", "wrong");
  await expect(page.getByText("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง")).toBeVisible();
});
test("player cannot open admin", async ({ page }) => {
  await login(page, "demo-player");
  const res = await page.goto("/admin/users");
  expect(res?.status()).toBe(404);
});
test("logout returns to login", async ({ page }) => {
  await login(page, "demo-player");
  await page.getByRole("button", { name: "ออกจากระบบ" }).click();
  await expect(page).toHaveURL(/\/login/);
});
```

- [ ] **Step 3: รันให้ล้ม** Run: `pnpm test:e2e` Expected: FAIL

- [ ] **Step 4: Implement ไฟล์ทั้งหมดตามรายละเอียด** (ระหว่างนี้ `/admin/users` เป็นหน้าเปล่าที่เรียก `requireAdmin` อยู่ได้ Task 8 จะเติมเนื้อหา)

- [ ] **Step 5: รันให้ผ่าน** Run: `pnpm test:e2e && pnpm lint && pnpm typecheck` Expected: ผ่านทั้งหมด

- [ ] **Step 6: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `feat(auth): add Auth.js credentials login, route protection and role-aware app shell`

---

### Task 7: Users service (admin)

**Files:**
- Create: `src/features/users/schema.ts`, `src/features/users/schema.test.ts`, `src/features/users/service.ts`, `src/features/users/service.int.test.ts`

**Interfaces:**
- Consumes: `db`, `users`, `teams`, `Actor`, `assertAdmin`, `DomainError`, `hashPassword`, `normalizeUsername`
- Produces:
  - `createUserSchema` (zod): `name` ไม่ว่าง (trim, ≤100), `username` (normalize แล้วต้องตรง `/^[a-z0-9._-]{3,32}$/`), `password` ≥ 8 ตัว, `role` enum, `teamId` เป็นจำนวนเต็มหรือ null, `position` (trim, ว่าง → null, ≤50) และ refine ให้ตรงกับ `users_role_team` (mentor ต้องมีทีม, role อื่นที่ไม่ใช่ player/mentor ต้องไม่มีทีม) โดยรายงาน error ที่ `teamId`
  - `updateUserSchema` = `createUserSchema` แต่ `password` optional (ว่าง = ไม่เปลี่ยน)
  - `type UserListItem = { id; name; username; role; teamId; teamName: string | null; position; isActive; isProtected }`
  - `listUsers(actor: Actor): Promise<UserListItem[]>` เรียงตาม `teams.display_order` (ไม่มีทีมอยู่ท้าย) → role → username
  - `createUser(actor: Actor, input: unknown): Promise<{ id: number }>`
  - `updateUser(actor: Actor, id: number, input: unknown): Promise<void>`
  - `setUserActive(actor: Actor, id: number, isActive: boolean): Promise<void>`
  - `deleteUser(actor: Actor, id: number): Promise<void>`

กติกา (ทุกฟังก์ชันเรียก `assertAdmin` ก่อน):
- ไม่พบผู้ใช้ → `DomainError("NOT_FOUND", "ไม่พบผู้ใช้")`
- เป้าหมาย `isProtected` → update, setActive และ delete ต้อง throw `DomainError("PROTECTED", "บัญชีตัวอย่างแก้ไขไม่ได้")`
- เป้าหมายคือตัวเอง → setActive(false), delete และ update ที่เปลี่ยน role ต้อง throw `DomainError("FORBIDDEN", "ไม่สามารถปิดใช้งาน ลบ หรือเปลี่ยน role ของบัญชีตัวเองได้")`
- username ซ้ำ (หลัง normalize) → `DomainError("CONFLICT", "ชื่อผู้ใช้นี้มีอยู่แล้ว")` ตรวจก่อน insert และจับ pg error `23505` เป็นด่านสุดท้าย
- `teamId` ที่ไม่มีอยู่ → `DomainError("VALIDATION", "ไม่พบทีมที่เลือก")`
- delete ที่ชน FK (pg error `23503` ใน slice ถัดไป) → `DomainError("CONFLICT", "ผู้ใช้นี้มีประวัติในระบบ ให้ปิดใช้งานแทนการลบ")`
- input ไม่ผ่าน zod → ปล่อย `ZodError` ขึ้นไปให้ `toActionError` แปลง
- `updatedAt = now()` ทุกครั้งที่แก้

- [ ] **Step 1: เขียน unit test ของ schema ที่ล้มก่อน**

```ts
const valid = { name: "ทดสอบ", username: "  New.User ", password: "password1", role: "player", teamId: null, position: "" };
test("normalizes username and empty position", () => {
  expect(createUserSchema.parse(valid)).toMatchObject({ username: "new.user", position: null });
});
test("mentor requires team", () => {
  const r = createUserSchema.safeParse({ ...valid, role: "mentor", teamId: null });
  expect(r.success).toBe(false);
  expect(r.error!.flatten().fieldErrors.teamId).toBeDefined();
});
test("product_owner must not have team", () => {
  expect(createUserSchema.safeParse({ ...valid, role: "product_owner", teamId: 3 }).success).toBe(false);
});
test("password at least 8 chars on create, optional on update", () => {
  expect(createUserSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
  expect(updateUserSchema.safeParse({ ...valid, password: "" }).success).toBe(true);
});
test("username charset", () => {
  expect(createUserSchema.safeParse({ ...valid, username: "มกุล" }).success).toBe(false);
});
```

- [ ] **Step 2: เขียน integration test ของ service ที่ล้มก่อน**

```ts
let admin: Actor, team0: number, protectedId: number, playerId: number;
beforeEach(async () => {
  await resetDemo(db, { DEMO_RESET: "true" });
  const sm = await db.query.users.findFirst({ where: eq(users.username, "demo-scrummaster") });
  // admin ที่ไม่ protected ใช้ทดสอบกรณีทำกับตัวเอง
  const [a2] = await db.insert(users).values({ name: "แอดมิน", username: "admin2", passwordHash: "x", role: "administrator" }).returning();
  admin = { id: a2.id, role: "administrator", teamId: null };
  team0 = (await db.query.teams.findFirst({ where: eq(teams.displayOrder, 0) }))!.id;
  protectedId = sm!.id;
  playerId = (await db.query.users.findFirst({ where: eq(users.username, "p0-1") }))!.id;
});
const newUser = () => ({ name: "ใหม่", username: "newbie", password: "password1", role: "player", teamId: team0, position: "" });

test("non-admin cannot create", async () => {
  await expect(createUser({ id: playerId, role: "player", teamId: team0 }, newUser())).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("admin creates user with hashed password that can log in", async () => {
  await createUser(admin, newUser());
  expect(await verifyCredentials("newbie", "password1")).toMatchObject({ teamId: team0 });
});
test("duplicate username differing by case is rejected", async () => {
  await expect(createUser(admin, { ...newUser(), username: "P0-1" })).rejects.toMatchObject({ code: "CONFLICT" });
});
test("unknown team rejected", async () => {
  await expect(createUser(admin, { ...newUser(), teamId: 999999 })).rejects.toMatchObject({ code: "VALIDATION" });
});
test("protected account cannot be updated, deactivated or deleted", async () => {
  await expect(updateUser(admin, protectedId, { ...newUser(), username: "demo-scrummaster", role: "scrum_master", teamId: null })).rejects.toMatchObject({ code: "PROTECTED" });
  await expect(setUserActive(admin, protectedId, false)).rejects.toMatchObject({ code: "PROTECTED" });
  await expect(deleteUser(admin, protectedId)).rejects.toMatchObject({ code: "PROTECTED" });
});
test("admin cannot deactivate, delete or change role of self", async () => {
  await expect(setUserActive(admin, admin.id, false)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(deleteUser(admin, admin.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(updateUser(admin, admin.id, { name: "แอดมิน", username: "admin2", password: "", role: "player", teamId: null, position: "" })).rejects.toMatchObject({ code: "FORBIDDEN" });
});
test("update without password keeps old password", async () => {
  await updateUser(admin, playerId, { name: "เปลี่ยนชื่อ", username: "p0-1", password: "", role: "player", teamId: team0, position: "" });
  expect(await verifyCredentials("p0-1", "demo1234")).toMatchObject({ name: "เปลี่ยนชื่อ" });
});
test("deactivated user cannot log in", async () => {
  await setUserActive(admin, playerId, false);
  expect(await verifyCredentials("p0-1", "demo1234")).toBeNull();
});
test("delete removes unreferenced user", async () => {
  await deleteUser(admin, playerId);
  expect(await db.$count(users, eq(users.id, playerId))).toBe(0);
});
test("listUsers requires admin and returns team names", async () => {
  await expect(listUsers({ id: playerId, role: "player", teamId: team0 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  const list = await listUsers(admin);
  expect(list.find((u) => u.username === "p0-1")).toMatchObject({ teamName: "มกุล 0" });
});
```

- [ ] **Step 3: รันให้ล้ม** Run: `pnpm test && pnpm test:int` Expected: FAIL (module not found)

- [ ] **Step 4: Implement `schema.ts` และ `service.ts`**

- [ ] **Step 5: รันให้ผ่าน** Run: `pnpm test && pnpm test:int` Expected: all passed

- [ ] **Step 6: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `feat(users): admin user management service with demo-account and self-lockout protection`

---

### Task 8: หน้า `/admin/users`, หน้าสมาชิกทีม

**Files:**
- Create: `src/features/teams/queries.ts`, `src/features/teams/queries.int.test.ts`, `src/app/(app)/teams/[id]/page.tsx`, `src/app/(app)/admin/users/page.tsx`, `src/app/(app)/admin/users/user-form.tsx`, `src/app/(app)/admin/users/actions.ts`, `e2e/admin-users.spec.ts`

**Interfaces:**
- Consumes: `listUsers`, `createUser`, `updateUser`, `setUserActive`, `deleteUser`, `requireUser`, `requireAdmin`, `toActionError`, `ActionResult`
- Produces:
  - `listTeams(): Promise<{ id; name; displayOrder; color; imagePath }[]>` เรียงตาม `displayOrder`
  - `getTeamWithMembers(id: number): Promise<{ team: {...}; mentors: Member[]; players: Member[] } | null>` โดย `Member = { id; name; position }` เฉพาะ `isActive` และเรียง player ที่มี position ขึ้นก่อน แล้วตามด้วย username
  - actions: `createUserAction`, `updateUserAction`, `setUserActiveAction`, `deleteUserAction` คืน `ActionResult` และเรียก `revalidatePath("/admin/users")` เมื่อสำเร็จ

UI:
- `/admin/users`: ตารางคอลัมน์ ชื่อ, ชื่อผู้ใช้, role (ภาษาไทยตาม Task 6), ทีม, ตำแหน่ง, สถานะ (`Badge` "ใช้งาน" / "ปิดใช้งาน") และ action
  - แถว `isProtected` แสดง badge "บัญชีตัวอย่าง" และไม่มีปุ่มแก้ไข ปิดใช้งาน หรือลบ
  - ปุ่ม "เพิ่มผู้ใช้" เปิด `Dialog` ที่มี `user-form` ช่องทีมเป็น `Select` จาก `listTeams()` และถูก disable เมื่อ role ไม่ใช่ player หรือ mentor
  - การลบต้องยืนยันใน `Dialog` (ห้ามใช้ `window.confirm`)
  - ผลลัพธ์แสดงผ่าน toast และ field error แสดงใต้ช่อง
- `/teams/[id]`: ชื่อทีม รูป และแถบสีทีม ตามด้วยรายชื่อพี่เลี้ยงและผู้เล่น (วงกลมอักษรตัวแรกของชื่อ, ชื่อ, ตำแหน่ง) ทุก role ดูได้ทุกทีม ถ้า id ไม่มีอยู่ → `notFound()`

- [ ] **Step 1: เขียน integration test ของ queries ที่ล้มก่อน**

```ts
beforeEach(() => resetDemo(db, { DEMO_RESET: "true" }));
test("listTeams returns 10 teams in order", async () => {
  const t = await listTeams();
  expect(t.map((x) => x.name)).toEqual(Array.from({ length: 10 }, (_, i) => `มกุล ${i}`));
});
test("team 0 members split by role, inactive hidden, leader first", async () => {
  const t0 = (await listTeams())[0];
  await db.update(users).set({ isActive: false }).where(eq(users.username, "p0-2"));
  const r = await getTeamWithMembers(t0.id);
  expect(r!.mentors.map((m) => m.name)).toContain("พี่เลี้ยงตัวอย่าง");
  expect(r!.players.some((p) => p.name === "ผู้เล่นตัวอย่าง")).toBe(true);
  expect(r!.players.find((p) => p.position === "ประธานมกุล")).toBe(r!.players[0]);
  expect(await db.$count(users, and(eq(users.teamId, t0.id), eq(users.role, "player"), eq(users.isActive, true)))).toBe(r!.players.length);
});
test("unknown team returns null", async () => {
  expect(await getTeamWithMembers(999999)).toBeNull();
});
```

- [ ] **Step 2: เขียน E2E ที่ล้มก่อน `e2e/admin-users.spec.ts`** (ใช้ helper `login` จาก `auth.spec.ts` ย้ายไป `e2e/helpers.ts`)

```ts
test("scrummaster creates a player who can then log in", async ({ page, browser }) => {
  await login(page, "demo-scrummaster");
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "เพิ่มผู้ใช้" }).click();
  await page.getByLabel("ชื่อ", { exact: true }).fill("ผู้เล่นใหม่");
  await page.getByLabel("ชื่อผู้ใช้").fill("e2e-new");
  await page.getByLabel("รหัสผ่าน").fill("password1");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByRole("cell", { name: "e2e-new" })).toBeVisible();
  const other = await browser.newPage();
  await login(other, "e2e-new", "password1");
  await expect(other.getByText("สวัสดี ผู้เล่นใหม่")).toBeVisible();
});
test("protected demo row has no edit actions", async ({ page }) => {
  await login(page, "demo-scrummaster");
  await page.goto("/admin/users");
  const row = page.getByRole("row", { name: /demo-player/ });
  await expect(row.getByText("บัญชีตัวอย่าง")).toBeVisible();
  await expect(row.getByRole("button")).toHaveCount(0);
});
test("player sees own team members", async ({ page }) => {
  await login(page, "demo-player");
  await page.getByRole("link", { name: "ทีมของฉัน" }).click();
  await expect(page.getByRole("heading", { name: "มกุล 0" })).toBeVisible();
  await expect(page.getByText("พี่เลี้ยงตัวอย่าง")).toBeVisible();
});
```

- [ ] **Step 3: รันให้ล้ม** Run: `pnpm test:int && pnpm test:e2e` Expected: FAIL

- [ ] **Step 4: Implement queries, actions และหน้า**

- [ ] **Step 5: รันให้ผ่าน** Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e` Expected: ผ่านทั้งหมด

- [ ] **Step 6: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `feat(users): admin users page and team members page`

---

### Task 9: CI และเอกสาร

**Files:**
- Create: `.github/workflows/ci.yml`, `README.md`
- Modify: `AGENTS.md` (หัวข้อ Tech Stack บรรทัดแรก, Commands, Project Structure), `docs/handoff.md` (ขั้นตอนถัดไป)

**Interfaces:**
- Consumes: scripts `lint`, `typecheck`, `test`, `test:int`, `test:e2e`, `db:migrate`, `demo:reset`

- [ ] **Step 1: เขียน `.github/workflows/ci.yml`**
  - trigger: `push` และ `pull_request`
  - job เดียวบน `ubuntu-latest` มี service `postgres:17` (password `postgres`, port `54329:5432`, health check `pg_isready`)
  - ก่อน test สร้าง DB `scrumification_test` และ `scrumification_e2e` ด้วย `psql`
  - env ตาม `.env.example` และ `AUTH_SECRET` ตั้งเป็นค่า random ต่อการรัน (เช่น `openssl rand -base64 32` เขียนลง `$GITHUB_ENV`)
  - ขั้นตอน: checkout → `pnpm/action-setup` → `actions/setup-node` (ใช้ Node major เดียวกับที่ใช้ตอน scaffold และ cache pnpm) → `pnpm install --frozen-lockfile` → `pnpm lint` → `pnpm typecheck` → `pnpm test` → `pnpm test:int` → `pnpm exec playwright install --with-deps chromium` → `pnpm test:e2e` → upload `playwright-report/` เมื่อ fail

- [ ] **Step 2: เขียน `README.md`** สั้นๆ ภาษาไทย มีเนื้อหา:
  - โปรเจกต์คืออะไร และลิงก์ไป `docs/`
  - เริ่มบนเครื่อง: `cp .env.example .env` → `pnpm install` → `pnpm db:up` → `pnpm db:migrate` → `DEMO_RESET=true pnpm demo:reset` → `pnpm dev`
  - ตารางบัญชี demo ทั้ง 4 บัญชี และรหัสผ่าน `demo1234` ระบุชัดว่าเป็นข้อมูลสมมติ
  - คำสั่ง test

- [ ] **Step 3: อัปเดต `AGENTS.md`**
  - หัวข้อ Tech Stack: เปลี่ยน "Next.js app is planned and not yet scaffolded" เป็นข้อความว่า scaffold แล้ว
  - หัวข้อ Commands: แทนบล็อก "Expected once created" ด้วยคำสั่งจริง (`pnpm db:up`, `pnpm db:generate`, `pnpm db:migrate`, `DEMO_RESET=true pnpm demo:reset`, `pnpm test`, `pnpm test:int`, `pnpm test:e2e`, `pnpm typecheck`) และเปลี่ยน "Tests and deployment commands: TBD" ให้เหลือแค่ deployment ที่ยัง TBD
  - หัวข้อ Project Structure: ใส่โครงสร้างจริงตาม File Structure ของ plan นี้

- [ ] **Step 4: อัปเดต `docs/handoff.md` หัวข้อขั้นตอนถัดไป** ว่า slice 1 เสร็จแล้ว และถัดไปคือเขียน plan ของ slice 2 (กิจกรรม + เช็กอิน)

- [ ] **Step 5: ตรวจรอบสุดท้ายบนเครื่อง**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int && pnpm test:e2e`
Expected: ผ่านทั้งหมด (ตัว CI จะรันได้หลัง push ซึ่งเป็นหน้าที่ของเจ้าของโปรเจกต์)

- [ ] **Step 6: Commit** (เฉพาะเมื่อได้รับคำสั่ง) `ci: run lint, typecheck, unit, integration and e2e tests on GitHub Actions` และ `docs: document local setup, demo accounts and slice 1 commands`
