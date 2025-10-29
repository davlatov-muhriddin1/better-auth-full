import ReturnButton from "@/components/ReturnButton";
import SignOutButton from "@/components/SignOutButton";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function Page() {
  // 1️⃣ So‘rov (request) headerlarini olish
  // Bu headerlar orqali foydalanuvchining sessiya ma’lumotlari olinadi
  const headersList = await headers();

  // 2️⃣ better-auth orqali foydalanuvchi sessiyasini olish
  // Agar foydalanuvchi login bo‘lgan bo‘lsa, session obyektida uning ma’lumotlari (id, email, role, va h.k.) bo‘ladi
  const session = await auth.api.getSession({ headers: headersList });

  // 3️⃣ Agar foydalanuvchi tizimga kirmagan bo‘lsa — login sahifasiga yo‘naltirish
  if (!session) return redirect("/auth/login");

  // 4️⃣ Foydalanuvchining postlar ustida "to‘liq" huquqi bor-yo‘qligini tekshirish
  // userHasPermission — better-auth funksiyasi bo‘lib, u siz yaratgan `ac` (access control) asosida ruxsatni tekshiradi
  // Bu yerda biz tekshiryapmiz: foydalanuvchi postlarni update yoki delete qila oladimi?
  const FULL_POST_ACCESS = await auth.api.userHasPermission({
    headers: headersList, // foydalanuvchining sessiyasini aniqlash uchun
    body: {
      permission: {
        posts: ["update", "delete"], // tekshirilayotgan amallar
      },
    },
  });

  return (
    <div className="px-8 py-16 container mx-auto max-w-7xl space-y-8">
      <div className="space-y-8">
        <ReturnButton href="/" label="Home" />
        <h1 className="text-3xl font-bold">Profile</h1>
      </div>

      <div className="flex items-center gap-2">
        {session.user.role === "ADMIN" && (
          <Button size={"sm"} asChild>
            <Link href={"/admin/dashboard"}>Admin Dashboard</Link>
          </Button>
        )}
        <SignOutButton />
      </div>

      <div className="text-2xl font-bold">Permissons</div>
      <div className="space-x-4">
        <Button size={"sm"}>MANAGE OWN POSTS</Button>
        <Button size={"sm"} disabled={!FULL_POST_ACCESS.success}>
          MANAGE ALL POSTS
        </Button>
      </div>

      <pre className="text-sm overflow-clip">
        {JSON.stringify(session, null, 2)}
      </pre>
    </div>
  );
}
