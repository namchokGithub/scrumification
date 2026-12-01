import { requireUser } from "@/lib/session";
import { SAMPLE_BOARD } from "./sample-board";

const COLUMN_STYLE = {
  Todo: "border-t-slate-400",
  Doing: "border-t-amber-500",
  Done: "border-t-emerald-500",
} as const;

export default async function KanbanPage() {
  await requireUser();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Kanban</h1>
        <p className="text-sm text-muted-foreground">บอร์ดตัวอย่างสำหรับดูขั้นตอนการทำงาน ยังไม่บันทึกข้อมูล</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {SAMPLE_BOARD.map(({ column, cards }) => (
          <section
            key={column}
            aria-label={column}
            className={`flex flex-col gap-3 rounded-md border border-t-4 bg-muted/30 p-3 ${COLUMN_STYLE[column]}`}
          >
            <h2 className="flex items-center justify-between font-semibold">
              {column}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                <span className="sr-only">จำนวนการ์ด </span>
                {cards.length}
              </span>
            </h2>
            {cards.map((card) => (
              <article key={card.id} className="flex flex-col gap-1 rounded-md border bg-background p-3 text-sm">
                <h3 className="font-medium">Item #{card.id}</h3>
                <p>{card.title}</p>
                <p className="text-xs text-muted-foreground">{card.owner}</p>
              </article>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
