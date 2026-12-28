"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { QrCode } from "@/components/qr-code";
import { adminApi, errorMessage } from "@/lib/admin-api";

import { roleHint, roleLabel, useAdmin } from "./admin-context";
import { NewPasswordFields, passwordsDiffer, readNewPassword } from "./new-password-fields";
import { Badge, cardClass, ErrorNote, Field, inputClass, Notice, PageHeading, PrimaryButton, SecondaryButton } from "./ui";

/** Sends a form, and keeps track of whether it is busy and what went wrong. */
function useSend() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  }
  return { busy, error, setError, send };
}

function Card({ id, title, aside, children }: { id: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`grid grid-cols-1 gap-5 p-5 sm:p-6 ${cardClass}`}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 id={id} className="font-display text-xl font-extrabold text-navy-900">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function NameCard() {
  const { admin, setAdmin } = useAdmin();
  const { busy, error, send } = useSend();
  const [notice, setNotice] = useState<string | null>(null);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    void send(async () => {
      setAdmin(await adminApi.rename(name));
      setNotice("Name saved.");
    });
  }

  return (
    <Card id="name-heading" title="Your details">
      <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
        <div>
          <dt className="text-ink-muted">Email</dt>
          <dd className="font-medium text-ink">{admin.email}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Role</dt>
          <dd className="font-medium text-ink">
            {roleLabel[admin.role]}. <span className="font-normal text-ink-muted">{roleHint[admin.role]}</span>
          </dd>
        </div>
      </dl>
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="flex-[1_1_240px]">
          <Field label="Name" htmlFor="my-name">
            <input id="my-name" name="name" required maxLength={120} defaultValue={admin.name} autoComplete="name" className={inputClass} />
          </Field>
        </div>
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save name"}
        </PrimaryButton>
      </form>
      <ErrorNote>{error}</ErrorNote>
      <Notice>{notice}</Notice>
    </Card>
  );
}

function PasswordCard() {
  const { busy, error, setError, send } = useSend();
  const [notice, setNotice] = useState<string | null>(null);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const password = readNewPassword(form);
    setNotice(null);
    if (password === null) return setError(passwordsDiffer);
    void send(async () => {
      await adminApi.changePassword(String(form.get("current")), password);
      element.reset();
      setNotice("Password changed. You were signed out everywhere else.");
    });
  }

  return (
    <Card id="password-heading" title="Password">
      <form onSubmit={save} className="grid max-w-md gap-5">
        <Field label="Current password" htmlFor="current-password">
          <input id="current-password" name="current" type="password" autoComplete="current-password" required className={inputClass} />
        </Field>
        <NewPasswordFields />
        <ErrorNote>{error}</ErrorNote>
        <div>
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Saving…" : "Change password"}
          </PrimaryButton>
        </div>
      </form>
      <Notice>{notice}</Notice>
    </Card>
  );
}

/** Asks for the password before two-step sign-in is turned on or off. */
function PasswordStep({ label, busyLabel, busy, onSubmit }: { label: string; busyLabel: string; busy: boolean; onSubmit: (password: string) => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(String(new FormData(event.currentTarget).get("password")));
      }}
      className="flex max-w-xl flex-wrap items-end gap-3"
    >
      <div className="flex-[1_1_220px]">
        <Field label="Your password" htmlFor="two-step-password">
          <input id="two-step-password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </Field>
      </div>
      <SecondaryButton type="submit" disabled={busy}>
        {busy ? busyLabel : label}
      </SecondaryButton>
    </form>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-4 rounded-xl border border-amber-300 bg-amber-50 p-5">
      <div>
        <h3 className="font-semibold text-amber-950">Save your recovery codes now</h3>
        <p className="mt-1 text-sm text-amber-950">
          If you lose your phone, each of these lets you sign in once. They are not shown again. Print them, or keep them in a password manager.
        </p>
      </div>
      <ul className="grid max-w-md grid-cols-2 gap-x-8 gap-y-1 font-mono text-ink">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <SecondaryButton
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(codes.join("\n")).then(
              () => setCopied(true),
              () => undefined,
            )
          }
        >
          {copied ? "Copied" : "Copy all"}
        </SecondaryButton>
        <PrimaryButton type="button" onClick={onDone}>
          I saved them
        </PrimaryButton>
      </div>
    </div>
  );
}

function TwoStepCard() {
  const { admin, setAdmin } = useAdmin();
  const { busy, error, setError, send } = useSend();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code"));
    void send(async () => {
      const answer = await adminApi.confirmTwoStep(code);
      setCodes(answer.codes);
      setSetup(null);
      setAdmin({ ...admin, two_step_enabled: true });
    });
  }

  let content: ReactNode;
  if (codes) {
    content = <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />;
  } else if (setup) {
    content = (
      <form onSubmit={confirm} className="grid gap-6 sm:grid-cols-[180px_1fr]">
        <div className="size-[180px]">
          <QrCode value={setup.uri} label="QR code for your authenticator app" />
        </div>
        <div className="grid max-w-md content-start gap-4">
          <p className="text-sm text-ink">
            Scan this with an authenticator app, such as Google Authenticator or Microsoft Authenticator. Both are free. If you can&rsquo;t scan it, add this key by hand:
          </p>
          <p className="font-mono text-sm break-all text-ink">{setup.secret.match(/.{1,4}/g)?.join(" ")}</p>
          <Field label="The 6 digits the app shows" htmlFor="setup-code">
            <input id="setup-code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={10} className={`${inputClass} max-w-48 text-lg tracking-widest tabular-nums`} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Checking…" : "Turn on"}
            </PrimaryButton>
            <SecondaryButton
              type="button"
              onClick={() => {
                setSetup(null);
                setError(null);
              }}
            >
              Cancel
            </SecondaryButton>
          </div>
        </div>
      </form>
    );
  } else if (admin.two_step_enabled) {
    content = (
      <>
        <p className="max-w-2xl text-sm text-ink-muted">
          Signing in asks for a code from your authenticator app as well as your password. To move to a new phone, turn this off and on again.
        </p>
        <PasswordStep
          key="off"
          label="Turn off"
          busyLabel="Turning off…"
          busy={busy}
          onSubmit={(password) =>
            void send(async () => {
              await adminApi.turnOffTwoStep(password);
              setAdmin({ ...admin, two_step_enabled: false });
              setNotice("Two-step sign-in is off. Your password is enough to sign in.");
            })
          }
        />
      </>
    );
  } else {
    content = (
      <>
        <p className="max-w-2xl text-sm text-ink-muted">
          With this on, signing in also asks for a code from an app on your phone, so a stolen password is not enough. The admin panel holds students&rsquo; details, so every admin should turn it on.
        </p>
        <PasswordStep
          key="on"
          label="Set up"
          busyLabel="One moment…"
          busy={busy}
          onSubmit={(password) =>
            void send(async () => {
              setNotice(null);
              setSetup(await adminApi.startTwoStep(password));
            })
          }
        />
      </>
    );
  }

  return (
    <Card id="two-step-heading" title="Two-step sign-in" aside={<Badge tone={admin.two_step_enabled ? "good" : "warn"}>{admin.two_step_enabled ? "On" : "Off"}</Badge>}>
      {content}
      <ErrorNote>{error}</ErrorNote>
      <Notice>{notice}</Notice>
    </Card>
  );
}

export function MyAccount() {
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6">
      <PageHeading title="My account">How you sign in to the admin panel. An owner can change your email or role.</PageHeading>
      <TwoStepCard />
      <NameCard />
      <PasswordCard />
    </div>
  );
}
