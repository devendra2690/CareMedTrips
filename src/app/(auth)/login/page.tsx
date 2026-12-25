import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { isGoogleOAuthConfigured } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 via-teal-50/30 to-slate-100 px-4 py-12">
      <Suspense
        fallback={
          <div className="h-96 w-full max-w-md animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <LoginForm
          googleEnabled={isGoogleOAuthConfigured}
          showDevAccounts={process.env.NODE_ENV !== "production"}
        />
      </Suspense>
    </main>
  );
}
