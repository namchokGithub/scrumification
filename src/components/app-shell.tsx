import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import logo from "@/assets/images/MakulScrumLogo.png";
import type { CurrentUser } from "@/features/auth/service";
import { isAdmin } from "@/lib/permissions";
import { ADMIN_MENU, mainMenu } from "./nav/menu";
import { MobileNav } from "./nav/mobile-nav";
import { NavLinks } from "./nav/nav-links";

function Account({ user }: { user: CurrentUser }) {
  return (
    <div className="flex items-center gap-3">
      {isAdmin(user) && (
        <span className="rounded-full bg-linear-to-r from-blue-600 to-red-600 px-2 py-0.5 text-xs font-semibold text-white">
          ทีมงาน
        </span>
      )}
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
  const staff = isAdmin(user);
  return (
    // data-theme-staff switches the color tokens (globals.css) for admins.
    <div className="flex min-h-full flex-1 flex-col" data-theme-staff={staff || undefined}>
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        {staff && <div aria-hidden className="h-0.5 bg-linear-to-r from-staff-blue via-staff-blue to-staff-red" />}
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
          <MobileNav items={items} adminGroups={staff ? ADMIN_MENU : []} footer={<Account user={user} />} />
          <Link href="/" className="mr-2 shrink-0" aria-label="MakulScrum หน้าหลัก">
            <Image src={logo} alt="" height={36} className="h-9 w-auto" priority />
          </Link>
          <nav aria-label="เมนูหลัก" className="hidden flex-1 lg:block">
            <NavLinks items={items} className="flex items-center gap-0.5" />
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <div className="hidden lg:block">
              <Account user={user} />
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4">{children}</main>
    </div>
  );
}
