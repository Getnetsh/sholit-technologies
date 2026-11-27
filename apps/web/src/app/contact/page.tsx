import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "../home-icon";
import { ContactForm } from "./contact-form";
import "./contact.css";

export const metadata: Metadata = {
  title: "Contact Us | Sholit Technologies PLC",
  description: "Get in touch with Sholit Technologies PLC about your technology project or service inquiry.",
};

const highlights = [
  ["bolt", "Quick Response", "We reply as soon as possible."],
  ["layers", "Project Support", "From idea to implementation."],
  ["support", "Expert Team", "Talk to our technology team."],
];

export default function ContactPage() {
  const contact = [
    { icon: "pin", label: "Office Location", value: process.env.SHOLIT_CONTACT_LOCATION },
    { icon: "mail", label: "Email", value: process.env.SHOLIT_CONTACT_EMAIL, scheme: "mailto:" },
    { icon: "phone", label: "Phone", value: process.env.SHOLIT_CONTACT_PHONE, scheme: "tel:" },
    { icon: "clock", label: "Working Hours", value: process.env.SHOLIT_CONTACT_HOURS },
  ].filter(({ value }) => value?.trim());

  return (
    <main id="main" className="contact-page">
      <section className="contact-hero" aria-labelledby="contact-title">
        <div className="contact-shell contact-hero-inner">
          <div className="contact-hero-copy">
            <p className="contact-pill"><HomeIcon name="message" />Get in Touch</p>
            <h1 id="contact-title">Contact <span>Us</span></h1>
            <p>Have a question, a project idea, or need a technology partner? We’d love to hear from you. Our team is ready to help you turn your ideas into real digital solutions.</p>
          </div>
          <div className="contact-hero-art" aria-hidden="true"><Image src="/images/sholit-contact.webp" alt="" fill preload sizes="(max-width: 800px) 100vw, 58vw" /></div>
          <ul className="contact-highlights">
            {highlights.map(([icon, title, description]) => <li key={title}><HomeIcon name={icon} /><div><strong>{title}</strong><p>{description}</p></div></li>)}
          </ul>
        </div>
      </section>

      <div className="contact-shell contact-layout">
        <div className="contact-info-column">
          <section className="contact-info" aria-labelledby="contact-info-title">
            <h2 id="contact-info-title">Our Contact Information</h2>
            {contact.length > 0 && <dl className="contact-details">
              {contact.map(({ icon, label, value, scheme }) => (
                <div key={label}><span><HomeIcon name={icon} /></span><div><dt>{label}</dt><dd>{scheme ? <a href={scheme + value?.trim()}>{value}</a> : value}</dd></div></div>
              ))}
            </dl>}
            <div className="contact-channels">
              <a href="#contact-message"><HomeIcon name="mail" /><span><strong>General inquiries</strong><small>Send us a message about services or support.</small></span></a>
              <Link href="/request-a-project"><HomeIcon name="layers" /><span><strong>Project inquiries</strong><small>Share your requirements, budget, and timeline.</small></span></Link>
              <Link href="/services"><HomeIcon name="code" /><span><strong>Explore our services</strong><small>Find the right expertise for your project.</small></span></Link>
            </div>
          </section>
          <section className="contact-privacy" id="contact-privacy" aria-labelledby="contact-privacy-title">
            <HomeIcon name="shield" />
            <div><h2 id="contact-privacy-title">How we use your details</h2><p>Sholit stores the details you submit so staff can review your inquiry and contact you about it.</p></div>
          </section>
        </div>

        <section className="contact-message" id="contact-message" aria-labelledby="contact-message-title">
          <header><span><HomeIcon name="mail" /></span><div><h2 id="contact-message-title">Send Us a Message</h2><p>Fill out the form below and we’ll get back to you.</p></div></header>
          <ContactForm />
        </section>
      </div>
    </main>
  );
}
