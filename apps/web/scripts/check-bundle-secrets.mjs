// Builds the website with made-up values for every server secret, then fails if any of
// them, or anything that looks like a real key, ends up in a file the browser can download.
//   pnpm check:web-secrets
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");

// The settings the API's example file lists that hold secrets, plus the website's own.
const example = readFileSync(join(web, "../api/.env.example"), "utf8");
const names = [...example.matchAll(/^([A-Z0-9_]+)=/gm)]
  .map((match) => match[1])
  .filter((name) => /(KEY|SECRET|PASSWORD|TOKEN|DATABASE_URL|REDIS_URL)/.test(name));
names.push("API_ORIGIN", "API_PROXY_SECRET");

const canaries = Object.fromEntries(
  names.map((name) => [name, name === "API_ORIGIN" ? "http://canary-api-origin.invalid" : `canary-${name.toLowerCase()}`]),
);

const build = spawnSync("pnpm", ["build"], {
  cwd: web,
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_API_URL: "/api", NEXT_PUBLIC_SITE_URL: "https://example.org", ...canaries },
});
if (build.status !== 0) process.exit(build.status ?? 1);

const patterns = [
  ["a Razorpay key", /\brzp_(test|live)_[A-Za-z0-9]{14}\b/],
  ["a Brevo key", /\bx(key|smtp)sib-[a-f0-9]{16}/],
  ["an AWS or R2 key", /\bAKIA[0-9A-Z]{16}\b/],
  ["a private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["a database address", /\b(postgres(ql)?|rediss?):\/\/[^\s"'`]*@/],
];

/** Everything the browser can get: scripts and styles, and the prerendered pages. */
function files(folder, wanted = () => true) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter(wanted);
}
const served = [
  ...files(join(web, ".next/static")),
  ...files(join(web, ".next/server/app"), (file) => /\.(html|rsc|body)$/.test(file)),
  ...files(join(web, "public")),
];

const problems = [];
for (const file of served) {
  const text = readFileSync(file, "latin1");
  const place = relative(web, file);
  for (const [name, value] of Object.entries(canaries)) {
    if (text.includes(value)) problems.push(`${place} contains the value of ${name}`);
  }
  for (const [what, pattern] of patterns) {
    if (pattern.test(text)) problems.push(`${place} contains what looks like ${what}`);
  }
}

if (problems.length) {
  console.error(`\nSecrets would reach the browser:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nChecked ${served.length} public files for ${names.length} server settings. None found.`);
