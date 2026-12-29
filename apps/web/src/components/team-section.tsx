import { mediaUrl, type TeamMember } from "@/lib/api";

import { Container } from "./container";
import { SectionHeading } from "./section-heading";
import { TeamDialog } from "./team-dialog";
import { TeamPhoto } from "./team-photo";

export function TeamSection({
  members,
  eyebrow,
  title,
  intro,
  readMore,
  close,
  className = "",
}: {
  members: TeamMember[];
  eyebrow: string;
  title: string;
  intro?: string;
  readMore: string;
  close: string;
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
            // English shown on a page in another language still breaks its words the English way.
            const lang = /[\u0900-\u0dff]/.test(member.description) ? undefined : "en";
            return (
              <li key={member.id} className="group relative">
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-sky-100 shadow-photo transition-shadow duration-300 group-hover:shadow-card-hover">
                  <TeamPhoto
                    name={member.name}
                    photo={photo}
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <h3 className="mt-5 font-display text-lg font-extrabold text-navy-900">{member.name}</h3>
                {member.position ? <p className="mt-1 text-sm font-semibold text-sky-600">{member.position}</p> : null}
                {member.description ? (
                  <>
                    <p
                      lang={lang}
                      className="mt-3 line-clamp-4 text-justify leading-relaxed hyphens-auto whitespace-pre-line text-ink-muted"
                    >
                      {member.description}
                    </p>
                    <TeamDialog
                      name={member.name}
                      position={member.position}
                      description={member.description}
                      lang={lang}
                      photo={photo}
                      readMore={readMore}
                      close={close}
                    />
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
