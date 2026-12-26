"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Button from "@/app/components/shared/Button";
import Input from "@/app/components/shared/Input";
import Logo from "@/app/components/shared/Logo";
import { Hash, Lock, Mail } from "@/app/components/shared/icons";

const FAILED = "Something went wrong. Check your connection and try again.";

async function post(url: string, body: Record<string, unknown>) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ok: res.ok, data: await res.json() };
  } catch {
    return { ok: false, data: { error: FAILED } };
  }
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Set once a code was asked for; the form then asks for it
  const [resetId, setResetId] = useState<string | null>(null);

  /** Has a code emailed; also used to send a new one. */
  async function requestCode() {
    setIsLoading(true);
    setError(null);
    const { ok, data } = await post("/api/auth/forgot-password", { email });
    setIsLoading(false);

    if (!ok) {
      setError(data.error ?? FAILED);
      return;
    }
    setCode("");
    setResetId(data.resetId);
  }

  async function handleReset(e: React.SyntheticEvent) {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    const { ok, data } = await post("/api/auth/reset-password", {
      resetId,
      code,
      password,
    });

    if (!ok) {
      setError(data.error ?? FAILED);
      setIsLoading(false);
      return;
    }

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    router.push(result?.error ? "/sign-in" : "/dashboard");
  }

  const problem = error && (
    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
      {error}
    </p>
  );

  return (
    <div className="min-h-screen bg-(--background) flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center justify-center">
          <Logo className="h-7" />
        </Link>

        <div className="rounded-2xl border border-(--border) bg-(--surface) p-8 shadow-sm">
          {resetId ? (
            <>
              <h1 className="text-2xl font-bold text-black dark:text-white mb-1">
                Check your email
              </h1>
              <p className="text-sm text-(--muted) mb-6">
                If{" "}
                <span className="font-medium text-black wrap-anywhere dark:text-white">
                  {email}
                </span>{" "}
                has an account, we sent it a 6-digit code. It works for 15
                minutes.
              </p>

              <form onSubmit={handleReset} className="space-y-4">
                <Input
                  label="Code"
                  leadingIcon={<Hash />}
                  pill
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  autoFocus
                  required
                />
                <Input
                  label="New password"
                  leadingIcon={<Lock />}
                  pill
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min. 8 characters"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {problem}
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  isLoading={isLoading}
                >
                  Change password
                </Button>
              </form>

              <div className="mt-5 flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={requestCode}
                  disabled={isLoading}
                  className="font-medium text-black underline-offset-4 hover:underline disabled:opacity-50 dark:text-white"
                >
                  Send a new code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetId(null);
                    setError(null);
                  }}
                  disabled={isLoading}
                  className="text-(--muted) underline-offset-4 hover:underline disabled:opacity-50"
                >
                  Use a different email
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-black dark:text-white mb-1">
                Reset your password
              </h1>
              <p className="text-sm text-(--muted) mb-6">
                We will email you a code to set a new one.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void requestCode();
                }}
                className="space-y-4"
              >
                <Input
                  label="Email"
                  leadingIcon={<Mail />}
                  pill
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {problem}
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  isLoading={isLoading}
                >
                  Email me a code
                </Button>
              </form>
            </>
          )}
        </div>

        <p className="mt-4 text-center text-sm text-(--muted)">
          Remembered it?{" "}
          <Link
            href="/sign-in"
            className="font-medium text-black underline-offset-4 hover:underline dark:text-white"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
