import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/button";
import type { CurrentUser } from "@/features/auth/service";
import { isAdmin } from "@/lib/permissions";
import { ADMIN_MENU, mainMenu } from "./nav/menu";
import { MobileNav } from "./nav/mobile-nav";
import { NavLinks } from "./nav/nav-links";

function Account({ user }: { user: CurrentUser }) {
  return (
    <div className="flex items-center gap-3">
      <span className="truncate text-sm text-muted-foreground">{user.name}</span>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          ออกจากระบบ
        </Button>
      </form>
    </div>
  );
}

export function AppShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  const items = mainMenu(user);
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
          <MobileNav items={items} adminGroups={isAdmin(user) ? ADMIN_MENU : []} footer={<Account user={user} />} />
          <Link href="/" className="mr-2 font-semibold">
            Scrumification
          </Link>
          <nav aria-label="เมนูหลัก" className="hidden flex-1 lg:block">
            <NavLinks items={items} className="flex items-center gap-0.5" />
          </nav>
          <div className="ml-auto hidden lg:block">
            <Account user={user} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4">{children}</main>
    </div>
  );
}
