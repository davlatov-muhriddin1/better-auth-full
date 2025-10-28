"use client";

import { useSession } from "@/lib/auth-client";
import { Button } from "./ui/button";
import Link from "next/link";

export default function GetStartedButton() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return (
      <Button size={"lg"} asChild>
        Get Started
      </Button>
    );
  }

  const href = session ? "/profile" : "/auth/login";

  return (
    <div className="flex flex-col items-center gap-4">
      <Button size={"lg"} asChild>
        <Link href={href}>Get Started</Link>
      </Button>

      {session && <p>Welcome Back, {session.user.name}!👋</p>}
    </div>
  );
}
