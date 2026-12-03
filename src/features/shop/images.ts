export type ShopItemType = "common" | "daily" | "special";

/** Default image per type, used when the admin leaves the image blank. */
export const ITEM_IMAGE: Record<ShopItemType, string> = {
  common: "/images/items/common.png",
  daily: "/images/items/daily.png",
  special: "/images/items/special.png",
};

/**
 * Preset images an admin can pick for a shop item. To add one, drop the file into
 * public/images/items/ and list it here (a unit test fails until both match).
 */
export const ITEM_IMAGES: readonly { path: string; label: string }[] = [
  { path: "/images/items/common.png", label: "ไอเทมทั่วไป" },
  { path: "/images/items/daily.png", label: "ไอเทมรายวัน" },
  { path: "/images/items/special.png", label: "ไอเทมพิเศษ" },
];

export const isItemImage = (p: string) => ITEM_IMAGES.some((i) => i.path === p);
