import Image from "next/image";
import { redirect } from "next/navigation";
import logo from "@/assets/images/MakulScrumLogo.png";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { safeCallbackPath } from "@/lib/callback-path";
import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const callbackUrl = safeCallbackPath(Array.isArray(params.callbackUrl) ? params.callbackUrl[0] : params.callbackUrl);
  // Check the DB, not just the JWT, so a deactivated user is not bounced back.
  if (await getCurrentUser()) redirect(callbackUrl);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Image src={logo} alt="MakulScrum" width={280} priority className="h-auto w-56 sm:w-72" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>เข้าสู่ระบบ</CardTitle>
        </CardHeader>
        <CardContent>
          <LoginForm callbackUrl={callbackUrl} />
        </CardContent>
      </Card>
    </main>
  );
}
