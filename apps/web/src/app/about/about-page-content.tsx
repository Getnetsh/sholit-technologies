import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "../home-icon";
import { founders as founderProfiles } from "../founder-cards";
import { localizedHref } from "../navigation-links";
import { services } from "../services";
import type { Locale } from "../site-copy";
import { siteCopy } from "../site-copy-server";
import { aboutValueIcons, founderCount } from "../site-copy-pages";
import "./about.css";

const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
const founderDisplayNames: Readonly<Record<string, string>> = {
  "Zinaw Shiferaw": "Zinaw.S",
  "Getnet Shiferaw": "Getnet.S",
  "Belay S.": "Belay.S",
  "Tadess S.": "Tadess.S",
};

/** English founder names give stable monogram initials in both languages. */
function founderPhoto(name: string | null): string | undefined {
  return founderProfiles.find((profile) => profile.name === name)?.image;
}

export async function founders(locale: Locale) {
  const c = await siteCopy(locale);
  const en = await siteCopy("en");
  return Array.from({ length: founderCount }, (_, index) => {
    const key = `founder.${index + 1}.name`;
    const englishName = en(key);
    const name = englishName
      ? founderDisplayNames[englishName] ?? c(key)
      : c(key);
    return {
      name,
      role: c(`founder.${index + 1}.role`),
      initials: initials(englishName ?? ""),
      image: founderPhoto(englishName),
    };
  }).filter((founder): founder is { name: string; role: string | null; initials: string; image: string | undefined } => Boolean(founder.name));
}

export async function AboutPageContent({ locale }: { locale: Locale }) {
  const c = await siteCopy(locale);
  const href = (path: string) => localizedHref(path, locale === "am");
  const arrow = <span aria-hidden="true">{"→"}</span>;
  const team = await founders(locale);
  const principles = [["vision", "mission"], ["eye", "vision"]].flatMap(([icon, key]) => {
    const title = c(`about.${key}.title`);
    return title ? [{ icon, title, text: c(`about.${key}.text`) }] : [];
  });
  const values = aboutValueIcons.flatMap((icon, index) => {
    const title = c(`about.value.${index + 1}`);
    return title ? [{ icon, title }] : [];
  });
  const facts = [
    { icon: "layers", value: services.length, label: c("about.fact.1") },
    { icon: "team", value: team.length, label: c("about.fact.2") },
    { icon: "globe", value: 2, label: c("about.fact.3") },
    { icon: "shield", value: c("about.fact.4.value"), label: c("about.fact.4") },
  ].filter((fact) => fact.label);

  return (
    <main id="main" className="about-page" lang={locale}>
      <section className="about-shell about-hero" aria-labelledby="about-title">
        <div className="about-hero-copy">
          {c("about.pill") && <p className="about-pill"><HomeIcon name="team" />{c("about.pill")}</p>}
          <h1 id="about-title">{c("about.hero.title")}{c("about.hero.title2") && <><br className="about-desktop-break" /> {c("about.hero.title2")}</>}</h1>
          {c("about.hero.lead") && <p>{c("about.hero.lead")}</p>}
          <div className="about-actions">
            {c("about.hero.primary") && <Link className="about-button" href={href("/services")}>{c("about.hero.primary")} {arrow}</Link>}
            {c("about.hero.secondary") && team.length > 0 && <a className="about-button about-button-outline" href="#founders">{c("about.hero.secondary")}</a>}
          </div>
        </div>
        <div className="about-hero-art">
          <div className="about-hero-picture">
            <Image src="/images/sholit-architecture.webp" alt={locale === "am" ? "የሾሊትን ምልክት የያዘ የሕንፃ ሥዕል" : "Architectural illustration featuring the Sholit brand"} fill preload sizes="(max-width: 740px) 100vw, 52vw" />
          </div>
        </div>
      </section>

      {principles.length > 0 && <section className="about-shell about-principles" aria-label={locale === "am" ? "ተልዕኮ እና ራዕይ" : "Mission and vision"}>
        {principles.map(({ icon, title, text }) => (
          <article key={title}>
            <HomeIcon name={icon} />
            <div><h2>{title}</h2>{text && <p>{text}</p>}</div>
          </article>
        ))}
      </section>}

      <section className="about-shell about-who" aria-labelledby="about-who-title">
        <div>
          {c("about.who.eyebrow") && <p className="about-eyebrow">{c("about.who.eyebrow")}</p>}
          <h2 id="about-who-title">{c("about.who.title")}</h2>
          {c("about.who.text") && <p>{c("about.who.text")}</p>}
          {c("about.who.link") && <Link className="about-button about-button-outline" href={href("/technologies")}>{c("about.who.link")} {arrow}</Link>}
        </div>
        {facts.length > 0 && <ul className="about-facts">
          {facts.map(({ icon, value, label }) => (
            <li key={icon}><HomeIcon name={icon} /><strong>{value}</strong><span>{label}</span></li>
          ))}
        </ul>}
      </section>

      <section className="about-shell about-engagement" aria-labelledby="about-engagement-title">
        <div className="about-section-title">
          <p className="about-eyebrow">{c("about.engagement.eyebrow")}</p>
          <h2 id="about-engagement-title">{c("about.engagement.title")}</h2>
        </div>
        <div className="about-engagement-grid">
          {[
            ["pin", "about.engagement.1.title", "about.engagement.1.text"],
            ["layers", "about.engagement.2.title", "about.engagement.2.text"],
            ["shield", "about.engagement.3.title", "about.engagement.3.text"],
            ["team", "about.engagement.4.title", "about.engagement.4.text"],
          ].map(([icon, titleKey, textKey]) => {
            const title = c(titleKey);
            return title ? (
              <article key={titleKey}>
                <span><HomeIcon name={icon} /></span>
                <div><h3>{title}</h3>{c(textKey) && <p>{c(textKey)}</p>}</div>
              </article>
            ) : null;
          })}
        </div>
      </section>

      {values.length > 0 && <section className="about-shell about-values" aria-labelledby="about-values-title">
        <div className="about-section-title">
          <h2 id="about-values-title" className="about-eyebrow">{c("about.values.title")}</h2>
          {c("about.values.intro") && <p>{c("about.values.intro")}</p>}
        </div>
        <ul>{values.map(({ icon, title }) => <li key={icon}><HomeIcon name={icon} /><span>{title}</span></li>)}</ul>
      </section>}

      {team.length > 0 && <section className="about-leadership" id="founders" aria-labelledby="about-leadership-title">
        <div className="about-shell">
          <div className="about-section-title">
            <h2 id="about-leadership-title">{c("about.leadership.title")}</h2>
            {c("about.leadership.scrollHint") && <p className="about-founder-scroll-hint">{c("about.leadership.scrollHint")}</p>}
          </div>
          <div className="about-founders" role="region" aria-label={locale === "am" ? "የመሥራቾች መገለጫዎች" : "Founder profiles"} tabIndex={0}>
            {team.map(({ name, role, initials: monogram, image }) => (
              <article className="about-founder-card" key={name}>
                {image ? (
                  <div className="about-founder-photo">
                    <Image className="founder-portrait" src={image} alt={name} width={112} height={112} />
                  </div>
                ) : (
                  <div className="about-founder-photo">
                    <span className="about-monogram" aria-hidden="true">{monogram}</span>
                  </div>
                )}
                <div className="about-founder-copy">
                  <h3>{name}</h3>
                  {role && <p className="about-founder-role">{role}</p>}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>}

      {c("about.cta.title") && <section className="about-shell about-cta" aria-labelledby="about-cta-title">
        <div className="about-cta-art" aria-hidden="true"><Image src="/images/sholit-globe.webp" alt="" fill sizes="(max-width: 740px) 100vw, 40vw" /></div>
        <div className="about-cta-copy">
          <h2 id="about-cta-title">{c("about.cta.title")}</h2>
          {c("about.cta.text") && <p>{c("about.cta.text")}</p>}
          {c("about.cta.button") && <Link className="about-button" href={href("/request-a-project")}>{c("about.cta.button")} {arrow}</Link>}
        </div>
      </section>}
    </main>
  );
}
