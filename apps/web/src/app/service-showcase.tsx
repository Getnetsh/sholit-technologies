import Link from "next/link";
import { services } from "./services";

const groups = [
  { title: "Build digital products", slugs: ["custom-software", "product-design"] },
  { title: "Put data and AI to work", slugs: ["artificial-intelligence", "data-analytics"] },
  { title: "Run secure platforms", slugs: ["cloud-devops", "cybersecurity"] },
  { title: "Modernize your business", slugs: ["digital-transformation", "it-consulting"] },
];
const serviceBySlug = new Map(services.map((service) => [service.slug, service]));

export function ServiceShowcase({ directory = false }: { directory?: boolean }) {
  const Heading = directory ? "h1" : "h2";
  const GroupHeading = directory ? "h2" : "h3";
  return (
    <section className="service-showcase" id="services" aria-labelledby="services-title">
      <div className="shell section">
        <div className="showcase-intro">
          <Heading id="services-title">Services</Heading>
          <p>Choose the outcome you’re working toward and explore the expertise behind it.</p>
        </div>
        <div className="showcase-groups">
          {groups.map((group) => (
            <section className="showcase-group" key={group.title} aria-label={group.title}>
              <GroupHeading>{group.title}</GroupHeading>
              <ul>
                {group.slugs.map((slug) => {
                  const service = serviceBySlug.get(slug);
                  if (!service) return null;
                  return (
                    <li key={slug}>
                      <Link href={`/services/${slug}`}>
                        <strong>{service.name}</strong>
                        <span>{service.description}</span>
                        <span className="showcase-arrow" aria-hidden="true">{"\u2197"}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
