import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InquiryForm } from "./inquiry-form";
import { apiRequest, isContentKind, parsePage } from "../content-api";
import type { ContentPage } from "../content-api";
import { PageIntro } from "../page-intro";
import Image from "next/image";
import { HomeIcon } from "../home-icon";
import { services } from "../services";

const solutionAreas = [
  { title: "Enterprise Systems", icon: "layers", description: "Connect workflows, records, and reporting in one place.", service: "digital-transformation" },
  { title: "Transportation & Logistics", icon: "bus", description: "Plan platforms for tracking, dispatch, and operational visibility.", service: "custom-software" },
  { title: "Educational Technology", icon: "book", description: "Design tools for learning, assessment, and academic operations.", service: "product-design" },
  { title: "Healthcare Technology", icon: "heart", description: "Explore platforms for appointments and secure record handling.", service: "cybersecurity" },
  { title: "Financial Technology", icon: "data", description: "Plan secure workflows for financial records and reporting.", service: "data-analytics" },
  { title: "Government Digital Services", icon: "screen", description: "Build accessible digital services and connect agency workflows.", service: "custom-software" },
];

const sections = {
  leadership: { title: "Our Leadership", description: "Meet the founders behind Sholit Technologies PLC." },
  solutions: { title: "Our Solutions", description: "Explore customizable technology solutions for key industries." },
  technologies: { title: "Technologies", description: "Explore the technologies used to build this website." },
  careers: { title: "Careers at Sholit", description: "Build your career with a team that engineers the digital future." },
  "request-a-project": { title: "Request a Project", description: "Tell us about your idea, goals, and delivery expectations." },
};

type Section = keyof typeof sections;
type Props = {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ page?: string | string[]; q?: string | string[]; service?: string | string[] }>;
};

function isSection(value: string): value is Section {
  return Object.hasOwn(sections, value);
}

export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  return isSection(section) ? sections[section] : {};
}

export default async function SectionPage({ params, searchParams }: Props) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  const { title, description } = sections[section];
  const query = await searchParams;
  const projectService = section === "request-a-project" ? services.find(({ slug }) => slug === query.service) : undefined;
  const page = parsePage(query.page);
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const pagination = (number: number) => `/${section}?${new URLSearchParams({ page: String(number), q: search })}`;
  let entries: ContentPage | undefined;
  if (isContentKind(section)) {
    const response = await apiRequest(`/api/v1/content/${section}?${new URLSearchParams({ page: String(page), q: search })}`);
    if (response?.ok) entries = await response.json() as ContentPage;
  }

  return (
    <main id="main" className={`shell section subpage public-page page-${section}`}>
      <div className="themed-page-intro">
        <PageIntro title={title} description={description} backHref={section === "leadership" ? "/about" : "/"} backLabel={section === "leadership" ? "About Us" : "Home"} />
        {(section === "solutions" || section === "careers") && <Image src={section === "solutions" ? "/images/sholit-projects.webp" : "/images/sholit-architecture.webp"} alt="" fill sizes="(max-width: 720px) 0px, 40vw" />}
      </div>
      {isContentKind(section) && (
        <div className="page-details">
          <form className="inquiry-form directory-search" method="get">
            <label>Search jobs<input name="q" type="search" maxLength={100} defaultValue={search} placeholder="Search for a job (e.g. Software Engineer)" /></label>
            <button className="button button-secondary" type="submit">Search</button>
          </form>
          {!entries && <p>Listings are temporarily unavailable.</p>}
          {entries?.items.length === 0 && <p>{search ? "No results match your search." : page > 1 ? "No entries on this page." : "There are no advertised positions at this time."}</p>}
          {entries?.items.map((entry) => (
            <article className="service public-panel" key={entry.slug}>
              <h2><Link href={`/${section}/${entry.slug}`}>{entry.title}</Link></h2>
              <p>{entry.summary}</p>
            </article>
          ))}
          <nav className="form-actions" aria-label="Listing pages">
            {page > 1 && <Link href={pagination(page - 1)}>Previous page</Link>}
            {entries?.has_next_page && page < 10000 && <Link href={pagination(page + 1)}>Next page</Link>}
          </nav>
        </div>
      )}
      {section === "leadership" && (
        <div className="page-details founder-grid">
          <article className="public-panel"><span aria-hidden="true">ZS</span><div><h2>Zinaw Shiferaw</h2><p>Founder</p></div></article>
          <article className="public-panel"><span aria-hidden="true">GS</span><div><h2>Getnet Shiferaw</h2><p>Co-Founder</p></div></article>
        </div>
      )}
      {section === "solutions" && (
        <div className="page-details">
          <h2>Proposed solutions</h2>
          <ul className="solution-grid">
            {solutionAreas.map((area) => (
              <li className="public-panel" key={area.title}>
                <HomeIcon name={area.icon} />
                <h3>{area.title}</h3>
                <p>{area.description}</p>
                <Link href={`/services/${area.service}`}>Explore relevant services</Link>
              </li>
            ))}
          </ul>
          <Link className="button" href="/request-a-project">Discuss a solution</Link>
        </div>
      )}
      {section === "technologies" && (
        <ul className="page-details"><li>Next.js, React, and TypeScript</li><li>Python and FastAPI</li><li>SQLAlchemy and PostgreSQL support</li></ul>
      )}
      {section === "request-a-project" && (
        <div className="project-brief-layout">
          <div className="public-panel public-form-panel">
            <InquiryForm kind="project" initialProjectType={projectService?.name} key={projectService?.slug ?? "general"} />
          </div>
          <aside className="public-panel project-brief-aside" aria-labelledby="project-brief-title">
            <h2 id="project-brief-title">What to include</h2>
            <ul className="public-list">
              <li>The result you want to achieve and who will use the solution.</li>
              <li>Any systems, data, or processes the solution needs to work with.</li>
              <li>A target date or budget range, if you know it.</li>
            </ul>
            {projectService && <p>Selected service: <Link href={`/services/${projectService.slug}`}>{projectService.name}</Link></p>}
            <h3>What happens after you submit?</h3>
            <p>You’ll receive a reference number. We’ll use the details you share to follow up about scope and next steps.</p>
            <Link href="/contact">Have a general question? Contact us</Link>
          </aside>
        </div>
      )}
    </main>
  );
}
