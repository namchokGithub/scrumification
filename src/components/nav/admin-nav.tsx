import { ADMIN_MENU } from "./menu";
import { NavLinks } from "./nav-links";

/** Admin section menu: a grouped sidebar on wide screens, one sideways-scrolling row on phones. */
export function AdminNav() {
  return (
    <nav aria-label="เมนูจัดการ" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:w-48 lg:shrink-0 lg:overflow-visible lg:px-0">
      <div className="flex gap-1 lg:sticky lg:top-4 lg:flex-col lg:gap-4">
        {ADMIN_MENU.map((g) => (
          <div key={g.label} className="flex gap-1 lg:flex-col">
            <p className="hidden px-3 text-xs font-medium text-muted-foreground lg:block">{g.label}</p>
            <NavLinks items={g.items} className="flex gap-1 lg:flex-col lg:gap-0.5" revealCurrent />
          </div>
        ))}
      </div>
    </nav>
  );
}
