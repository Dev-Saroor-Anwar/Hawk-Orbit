import { Field, inputClass } from "./ui";

const MIN_LENGTH = 10;

/** A new password, typed twice. */
export function NewPasswordFields() {
  return (
    <>
      <Field label="New password" htmlFor="new-password" hint={`At least ${MIN_LENGTH} characters. Several words in a row are easy to remember and hard to guess.`}>
        <input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={MIN_LENGTH} maxLength={200} className={inputClass} />
      </Field>
      <Field label="New password again" htmlFor="repeat-password">
        <input id="repeat-password" name="repeat" type="password" autoComplete="new-password" required className={inputClass} />
      </Field>
    </>
  );
}

/** The new password, or null when the two don't match. */
export function readNewPassword(form: FormData): string | null {
  const password = String(form.get("password") ?? "");
  return password === String(form.get("repeat") ?? "") ? password : null;
}

export const passwordsDiffer = "The two passwords are not the same. Type them again.";
