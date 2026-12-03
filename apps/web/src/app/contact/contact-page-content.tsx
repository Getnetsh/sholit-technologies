import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "../home-icon";
import { localizedHref } from "../navigation-links";
import type { Locale } from "../site-copy";
import { siteCopy } from "../site-copy-server";
import { sholitContact } from "../site-contact";
import { ContactForm } from "./contact-form";
import "./contact.css";

export async function ContactPageContent({ locale }: { locale: Locale }) {
  const c = await siteCopy(locale);
  const href = (path: string) => localizedHref(path, locale === "am");
  const highlights = (["bolt", "layers", "support"] as const).flatMap((icon, index) => {
    const title = c(`contact.highlight.${index + 1}.title`);
    return title ? [{ icon, title, text: c(`contact.highlight.${index + 1}.text`) }] : [];
  });
  const contact = [
    { icon: "mail", label: c("contact.label.email"), value: sholitContact.email, scheme: "mailto:" },
    { icon: "phone", label: c("contact.label.phone"), value: sholitContact.phone, scheme: "tel:" },
    { icon: "clock", label: c("contact.label.hours"), value: sholitContact.hours },
  ].filter(({ label, value }) => label && value?.trim());
  const channels = [
    { icon: "mail", href: "#contact-message", index: 1 },
    { icon: "layers", href: href("/request-a-project"), index: 2 },
    { icon: "code", href: href("/services"), index: 3 },
  ].flatMap((channel) => {
    const title = c(`contact.channel.${channel.index}.title`);
    return title ? [{ ...channel, title, text: c(`contact.channel.${channel.index}.text`) }] : [];
  });

  return (
    <main id="main" className="contact-page" lang={locale}>
      <section className="contact-hero" aria-labelledby="contact-title">
        <div className="contact-shell contact-hero-inner">
          <div className="contact-hero-copy">
            {c("contact.pill") && <p className="contact-pill"><HomeIcon name="message" />{c("contact.pill")}</p>}
            <h1 id="contact-title">{c("contact.title")} {c("contact.highlight") && <span>{c("contact.highlight")}</span>}</h1>
            {c("contact.lead") && <p>{c("contact.lead")}</p>}
            {c("contact.form.title") && <Link className="contact-hero-cta" href="#contact-message">{c("contact.form.title")} <span aria-hidden="true">{"→"}</span></Link>}
          </div>
          <div className="contact-hero-art" aria-hidden="true"><Image src="/images/sholit-contact.webp" alt="" fill preload sizes="(max-width: 800px) 100vw, 58vw" /></div>
          {highlights.length > 0 && <ul className="contact-highlights">
            {highlights.map(({ icon, title, text }) => <li key={icon}><HomeIcon name={icon} /><div><strong>{title}</strong>{text && <p>{text}</p>}</div></li>)}
          </ul>}
        </div>
      </section>

      <div className="contact-shell contact-layout">
        <div className="contact-info-column">
          <section className="contact-info" aria-labelledby="contact-info-title">
            <h2 id="contact-info-title">{c("contact.info.title")}</h2>
            {c("contact.hq.eyebrow") && <p className="contact-hq-eyebrow">{c("contact.hq.eyebrow")}</p>}
            <div className="contact-hq-grid" aria-label={c("contact.hq.title") ?? undefined}>
              <article className="contact-hq-card">
                <span className="contact-hq-code" aria-hidden="true">US</span>
                <div>
                  <p>{c("contact.label.us.location")}</p>
                  <strong>{sholitContact.usHeadquarters}</strong>
                  <span>{c("contact.hq.us.text")}</span>
                </div>
              </article>
              <article className="contact-hq-card">
                <span className="contact-hq-code" aria-hidden="true">EU</span>
                <div>
                  <p>{c("contact.label.eu.location")}</p>
                  <strong>{sholitContact.europeHeadquarters}</strong>
                  <span>{c("contact.hq.eu.text")}</span>
                </div>
              </article>
            </div>
            {contact.length > 0 && <dl className="contact-details">
              {contact.map(({ icon, label, value, scheme }) => (
                <div key={String(label)}><span><HomeIcon name={icon} /></span><div><dt>{label}</dt><dd>{scheme ? <a href={scheme + value?.trim()}>{value}</a> : value}</dd></div></div>
              ))}
            </dl>}
            {channels.length > 0 && <div className="contact-channels">
              {channels.map(({ icon, href: target, title, text }) => {
                const body = <><HomeIcon name={icon} /><span><strong>{title}</strong>{text && <small>{text}</small>}</span></>;
                return target.startsWith("#") ? <a key={icon} href={target}>{body}</a> : <Link key={icon} href={target}>{body}</Link>;
              })}
            </div>}
          </section>
          {c("contact.privacy.title") && <section className="contact-privacy" id="contact-privacy" aria-labelledby="contact-privacy-title">
            <HomeIcon name="shield" />
            <div><h2 id="contact-privacy-title">{c("contact.privacy.title")}</h2>{c("contact.privacy.text") && <p>{c("contact.privacy.text")}</p>}</div>
          </section>}
        </div>

        <section className="contact-message" id="contact-message" aria-labelledby="contact-message-title">
          <header><span><HomeIcon name="mail" /></span><div><h2 id="contact-message-title">{c("contact.form.title")}</h2>{c("contact.form.text") && <p>{c("contact.form.text")}</p>}</div></header>
          <ContactForm locale={locale} />
        </section>
      </div>
    </main>
  );
}
