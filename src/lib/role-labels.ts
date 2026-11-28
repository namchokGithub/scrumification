import type { Role } from "@/db/schema";

export const ROLE_LABELS: Record<Role, string> = {
  player: "ผู้เล่น",
  mentor: "พี่เลี้ยง",
  product_owner: "Product Owner",
  scrum_master: "ScrumMaster",
  administrator: "Administrator",
};
