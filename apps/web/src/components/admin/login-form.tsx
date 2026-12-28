"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { adminApi, ApiError, errorMessage } from "@/lib/admin-api";

import { ErrorNote, Field, inputClass, PrimaryButton } from "./ui";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Proof that the password was right, for the step that asks for a code.
  const [token, setToken] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      if (token) {
        await adminApi.loginWithCode(token, String(form.get("code")));
      } else {
        const answer = await adminApi.login(String(form.get("email")), String(form.get("password")));
        if ("two_step_token" in answer) {
          setToken(answer.two_step_token);
          setSubmitting(false);
          return;
        }
      }
      router.replace("/admin");
    } catch (err) {
      setError(errorMessage(err, "Could not sign in."));
      // The password step has expired, so it starts again.
      if (token && err instanceof ApiError && err.status === 401) setToken(null);
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-sm ring-1 ring-navy-900/10">
      <Image src="/brand/hawk-orbit-logo.png" alt="Hawk Orbit" width={640} height={312} className="h-10 w-auto" />
      <h1 className="mt-8 font-display text-2xl font-extrabold text-navy-900">
        {token ? "Enter the code from your phone" : "Sign in to the admin panel"}
      </h1>
      <form key={token ? "code" : "password"} onSubmit={onSubmit} className="mt-6 grid gap-5" noValidate={false}>
        {token ? (
          <Field label="Code" htmlFor="code" hint="The 6 digits in your authenticator app. Without your phone, type one of your recovery codes instead.">
            <input id="code" name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} autoFocus required maxLength={40} className={`${inputClass} text-lg tracking-widest tabular-nums`} />
          </Field>
        ) : (
          <>
            <Field label="Email" htmlFor="email">
              <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
            </Field>
            <Field label="Password" htmlFor="password">
              <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
            </Field>
          </>
        )}
        <ErrorNote>{error}</ErrorNote>
        <PrimaryButton type="submit" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </PrimaryButton>
        {token ? (
          <button
            type="button"
            onClick={() => {
              setToken(null);
              setError(null);
            }}
            className="min-h-11 text-sm font-semibold text-sky-600 hover:text-navy-900"
          >
            Use another account
          </button>
        ) : (
          <p className="text-sm text-ink-muted">Forgot your password? Ask an owner of the admin panel for a new link.</p>
        )}
      </form>
    </div>
  );
}
