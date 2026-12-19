import Image from "next/image";
import Link from "next/link";

import { navLinks, site } from "@/content/site";

import { Container } from "./container";

export function SiteFooter() {
  const hasContact = Boolean(site.email || site.phone || site.location);
  const socials = site.socials.filter((social) => social.href);

  return (
    <footer className="bg-navy-950 text-white">
      <Container className="grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <div className="inline-block rounded-xl bg-paper px-4 py-3">
            <Image src="/brand/hawk-orbit-logo.png" alt="Hawk Orbit" width={640} height={312} className="h-10 w-auto" />
          </div>
          <p className="mt-6 leading-relaxed text-white/75">{site.centralMessage}</p>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-sm font-semibold tracking-wide text-sky-100 uppercase">Explore</h2>
          <ul className="mt-4 grid gap-2">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-white/80 hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-sm font-semibold tracking-wide text-sky-100 uppercase">Contact</h2>
          {hasContact ? (
            <ul className="mt-4 grid gap-2 text-white/80">
              {site.email ? (
                <li>
                  <a href={`mailto:${site.email}`} className="hover:text-white">
                    {site.email}
                  </a>
                </li>
              ) : null}
              {site.phone ? (
                <li>
                  <a href={site.phoneHref} className="hover:text-white">
                    {site.phone}
                  </a>
                </li>
              ) : null}
              {site.location ? <li>{site.location}</li> : null}
            </ul>
          ) : (
            <p className="mt-4 text-white/80">
              <Link href="/contact" className="underline underline-offset-4 hover:text-white">
                Send us a message
              </Link>
            </p>
          )}
          {socials.length > 0 ? (
            <ul className="mt-6 flex flex-wrap gap-3">
              {socials.map((social) => (
                <li key={social.href}>
                  <a href={social.href} className="text-white/80 hover:text-white" rel="noopener noreferrer" target="_blank">
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Container>
      <div className="border-t border-white/10">
        <Container className="py-6 text-sm text-white/60">© 2026 Hawk Orbit. All rights reserved.</Container>
      </div>
    </footer>
  );
}
