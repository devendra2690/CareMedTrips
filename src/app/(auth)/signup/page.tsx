import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/SignupForm";
import { isGoogleOAuthConfigured } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Create Patient Account",
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 via-teal-50/30 to-slate-100 px-4 py-12">
      <Suspense
        fallback={
          <div className="h-96 w-full max-w-md animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <SignupForm googleEnabled={isGoogleOAuthConfigured} />
      </Suspense>
    </main>
  );
}
