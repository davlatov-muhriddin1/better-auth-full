import ReturnButton from "@/components/ReturnButton";

export default function Page() {
  return (
    <div className="px-8 py-16 container mx-auto max-w-7xl space-y-8">
      <div className="space-y-8">
        <ReturnButton href="/auth/login" label="Login" />
        <h1 className="text-3xl font-bold">Success</h1>
      </div>

      <p className="text-muted-foreground">
        Success You have successfully registered. Please Check your email for
        the verification link.
      </p>
    </div>
  );
}
