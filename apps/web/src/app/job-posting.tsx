import type { ContentEntry } from "./content-api";
import type { Locale } from "./site-copy";

export const employmentTypes = {
  full_time: { en: "Full-time", am: "የሙሉ ጊዜ" },
  part_time: { en: "Part-time", am: "የትርፍ ጊዜ" },
  contract: { en: "Contract", am: "የኮንትራት" },
  internship: { en: "Internship", am: "የሥራ ልምምድ" },
};

export const workplaceTypes = {
  on_site: { en: "On-site", am: "በሥራ ቦታ" },
  hybrid: { en: "Hybrid", am: "ድብልቅ" },
  remote: { en: "Remote", am: "በርቀት" },
};

function DeadlineIcon() {
  return (
    <svg
      className="job-deadline-icon"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4" />
      <path d="M8 2v4" />
      <path d="M3 10h18" />
      <path d="M12 14v3l2 1" />
    </svg>
  );
}

export function JobFacts({ entry, locale }: { entry: ContentEntry; locale: Locale }) {
  const location = locale === "am" ? entry.job_location_am || entry.job_location : entry.job_location;
  const deadline = entry.expires_on
    ? `${new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${entry.expires_on}T00:00:00Z`))} (EAT)`
    : undefined;
  const facts = [
    { label: locale === "am" ? "ቦታ" : "Location", value: location, lang: locale === "am" && !entry.job_location_am ? "en" : locale },
    { label: locale === "am" ? "የቅጥር ዓይነት" : "Employment type", value: entry.employment_type && employmentTypes[entry.employment_type]?.[locale], lang: locale },
    { label: locale === "am" ? "የሥራ አሰራር" : "Work arrangement", value: entry.workplace_type && workplaceTypes[entry.workplace_type]?.[locale], lang: locale },
    {
      label: locale === "am" ? "የማመልከቻ የመጨረሻ ቀን" : "Apply by",
      value: deadline,
      lang: locale,
      dateTime: entry.expires_on ?? undefined,
    },
  ].filter(({ value }) => value);
  if (!facts.length) return null;

  return (
    <dl className="job-facts" lang={locale}>
      {facts.map(({ label, value, lang, dateTime }) => (
        <div key={label} className={dateTime ? "job-fact-deadline" : "job-fact-item"}>
          {dateTime && <DeadlineIcon />}
          <dt>{label}</dt>
          <dd lang={lang}>{dateTime ? <time dateTime={dateTime}>{value}</time> : value}</dd>
        </div>
      ))}
    </dl>
  );
}
