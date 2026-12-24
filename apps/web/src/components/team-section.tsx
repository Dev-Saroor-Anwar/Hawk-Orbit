import Image from "next/image";

import { mediaUrl, type TeamMember } from "@/lib/api";

import { Container } from "./container";
import { SectionHeading } from "./section-heading";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function TeamSection({
  members,
  eyebrow = "Our team",
  title = "The people behind Hawk Orbit.",
  intro = "Mentors, volunteers and organisers who give their time so that more people can learn.",
  className = "",
}: {
  members: TeamMember[];
  eyebrow?: string;
  title?: string;
  intro?: string;
  className?: string;
}) {
  if (members.length === 0) return null;

  return (
    <section className={className}>
      <Container className="py-14 lg:py-16">
        <SectionHeading eyebrow={eyebrow} title={title} intro={intro} />
        <ul className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {members.map((member) => {
            const photo = mediaUrl(member.photo_url);
            return (
              <li key={member.id} className="group">
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-sky-100 shadow-photo transition-shadow duration-300 group-hover:shadow-card-hover">
                  {photo ? (
                    <Image
                      src={photo}
                      alt={member.name}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-full items-center justify-center font-display text-5xl font-extrabold text-navy-900/40"
                    >
                      {initials(member.name)}
                    </div>
                  )}
                </div>
                <h3 className="mt-5 font-display text-lg font-extrabold text-navy-900">{member.name}</h3>
                {member.position ? <p className="mt-1 text-sm font-semibold text-sky-600">{member.position}</p> : null}
                {member.description ? (
                  <p className="mt-3 leading-relaxed whitespace-pre-line text-ink-muted">{member.description}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
