import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { PageLoader } from "@/components/ui/PageLoader";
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
          <div className="w-full max-w-md">
            <PageLoader label="Loading sign in…" minHeight="min-h-[340px]" />
          </div>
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
