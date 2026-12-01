"use client";

import { useEffect, useState } from "react";
import type { Decision } from "@/features/shop/service";
import { markDecisionsSeenAction } from "./actions";

/** Shows decisions and marks them seen only once they are actually on screen. */
export function Notifications({ teamId, decisions }: { teamId: number; decisions: Decision[] }) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    markDecisionsSeenAction(
      teamId,
      decisions.map((d) => d.id),
    ).then((r) => {
      if (!cancelled && r.ok) setSeen(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section
      aria-label="การแจ้งเตือน"
      data-seen={seen ? "true" : "false"}
      className="flex flex-col gap-1 rounded-md border border-primary/40 bg-primary/5 p-3"
    >
      <h2 className="font-semibold">การแจ้งเตือน</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {decisions.map((d) => (
          <li key={d.id}>
            {d.status === "approved"
              ? `${d.itemName} ได้รับการอนุมัติแล้ว`
              : `${d.itemName} ถูกปฏิเสธ${d.rejectReason ? `: ${d.rejectReason}` : ""}`}
          </li>
        ))}
      </ul>
    </section>
  );
}
