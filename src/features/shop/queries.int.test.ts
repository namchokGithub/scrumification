import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { db } from "@/db/client";
import { shopItems } from "@/db/schema";
import { listShopForTeam } from "./queries";
import { buyItem } from "./service";
import { at, shopFixture } from "./test-setup";

let f: Awaited<ReturnType<typeof shopFixture>>;
beforeEach(async () => {
  f = await shopFixture();
});
const view = async (now: Date, id: number) => (await listShopForTeam(f.team9, now)).find((i) => i.id === id);

test("only active items are listed", async () => {
  await db.update(shopItems).set({ isActive: false }).where(eq(shopItems.id, f.common));
  expect(await view(at("2026-11-29T12:30:00"), f.common)).toBeUndefined();
});

test("daily is on sale only inside its window and until the daily limit", async () => {
  expect(await view(at("2026-11-29T10:00:00"), f.daily)).toMatchObject({ onSale: false, soldToday: 0, dailyLimit: 2 });
  const noon = at("2026-11-29T12:30:00");
  expect(await view(noon, f.daily)).toMatchObject({ onSale: true });
  await buyItem(f.admin, { teamId: f.team8, shopItemId: f.daily, quantity: 2 }, { now: noon });
  expect(await view(noon, f.daily)).toMatchObject({ onSale: false, soldToday: 2 });
  expect(await view(at("2026-11-30T12:30:00"), f.daily)).toMatchObject({ onSale: true, soldToday: 0 });
});

test("special is on sale while stock lasts; common always", async () => {
  const now = at("2026-11-29T10:00:00");
  expect(await view(now, f.common)).toMatchObject({ onSale: true });
  expect(await view(now, f.special)).toMatchObject({ onSale: true, stock: 1 });
  await buyItem(f.admin, { teamId: f.team8, shopItemId: f.special, quantity: 1 }, { now });
  expect(await view(now, f.special)).toMatchObject({ onSale: false, stock: 0 });
});

test("owned counts this team's purchases only", async () => {
  const now = at("2026-11-29T10:00:00");
  await buyItem(f.admin, { teamId: f.team9, shopItemId: f.common, quantity: 2 }, { now });
  await buyItem(f.admin, { teamId: f.team8, shopItemId: f.common, quantity: 5 }, { now });
  expect(await view(now, f.common)).toMatchObject({ owned: 2 });
});
