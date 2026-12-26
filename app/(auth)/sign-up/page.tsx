"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Button from "@/app/components/shared/Button";
import Input from "@/app/components/shared/Input";
import Logo from "@/app/components/shared/Logo";
import { Hash, Lock, Mail, User } from "@/app/components/shared/icons";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  // Set once a code has been emailed; the form then asks for the code
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [code, setCode] = useState("");

  /** Sends the details and has a code emailed; also used to send a new one. */
  async function requestCode() {
    setIsLoading(true);
    setError(null);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    setIsLoading(false);

    if (!res.ok) {
      setError(data.error ?? "Registration failed.");
      return;
    }
    setCode("");
    setPendingId(data.pendingId);
  }

  function handleSubmit(e: React.SyntheticEvent) {
    e.preventDefault();
    void requestCode();
  }

  /** Confirms the emailed code, which makes the account, then signs in. */
  async function handleVerify(e: React.SyntheticEvent) {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const res = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pendingId, code }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? "Could not confirm the code.");
      setIsLoading(false);
      return;
    }

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setIsLoading(false);

    if (result?.error) {
      router.push("/sign-in");
      return;
    }
    router.push("/dashboard");
  }

  // Google makes the account the first time someone signs in with it
  async function handleGoogle() {
    setIsGoogleLoading(true);
    await signIn("google", { callbackUrl: "/dashboard" });
  }

  return (
    <div className="min-h-screen bg-(--background) flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-8 flex items-center justify-center"
        >
          <Logo className="h-7" />
        </Link>

        <div className="rounded-2xl border border-(--border) bg-(--surface) p-8 shadow-sm">
          {pendingId ? (
            <>
              <h1 className="text-2xl font-bold text-black dark:text-white mb-1">
                Check your email
              </h1>
              <p className="text-sm text-(--muted) mb-6">
                We sent a 6-digit code to{" "}
                <span className="font-medium text-black dark:text-white">
                  {email}
                </span>
                . It works for 15 minutes.
              </p>

              <form onSubmit={handleVerify} className="space-y-4">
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

                {error && (
                  <p
                    role="alert"
                    className="text-sm text-red-600 dark:text-red-400"
                  >
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  isLoading={isLoading}
                >
                  Confirm email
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
                    setPendingId(null);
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
                Create an account
              </h1>
              <p className="text-sm text-(--muted) mb-6">
                Free forever. No credit card required.
              </p>

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full mb-4"
                onClick={handleGoogle}
                isLoading={isGoogleLoading}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </Button>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-(--border)" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-(--surface) px-2 text-(--muted)">or</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Name"
                  leadingIcon={<User />}
                  pill
                  type="text"
                  autoComplete="name"
                  placeholder="Jane Smith"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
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
                <Input
                  label="Password"
                  leadingIcon={<Lock />}
                  pill
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  helperText="At least 8 characters."
                  required
                />

                {error && (
                  <p className="text-sm text-red-600 dark:text-red-400">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  isLoading={isLoading}
                >
                  Create account
                </Button>
              </form>
            </>
          )}
        </div>

        <p className="mt-4 text-center text-sm text-(--muted)">
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="font-medium text-black underline-offset-4 hover:underline dark:text-white"
          >
            Sign in
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-(--muted)">
          <Link
            href="/privacy"
            className="underline-offset-4 hover:underline"
          >
            Privacy
          </Link>
        </p>
      </div>
    </div>
  );
}
