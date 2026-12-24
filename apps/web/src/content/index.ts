import type { Locale } from "@/i18n/config";

import * as en from "./en";
import * as hi from "./hi";
import * as kn from "./kn";
import * as ml from "./ml";
import * as ta from "./ta";

/** All the wording of the public website in one language. */
export type Content = typeof en;

const content: Record<Locale, Content> = { en, hi, ta, ml, kn };

/** The website's wording in the given language. */
export function contentFor(locale: Locale): Content {
  return content[locale];
}

/** "Hawk Orbit", with the registered legal name after it when there is one. */
export function businessName(site: Content["site"]): string {
  return site.legalName && site.legalName !== site.name ? `${site.name} (${site.legalName})` : site.name;
}

export { fill } from "./en/ui";
export type { ApplicationForm, ApplicationKind, Question } from "./en/applications";
export type { PolicyBlock, PolicySection, PolicySubsection } from "./en/privacy";
