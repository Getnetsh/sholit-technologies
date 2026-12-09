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

export function JobFacts({ entry, locale }: { entry: ContentEntry; locale: Locale }) {
  const location = locale === "am" ? entry.job_location_am || entry.job_location : entry.job_location;
  const facts = [
    { label: locale === "am" ? "ቦታ" : "Location", value: location, lang: locale === "am" && !entry.job_location_am ? "en" : locale },
    { label: locale === "am" ? "የቅጥር ዓይነት" : "Employment type", value: entry.employment_type && employmentTypes[entry.employment_type]?.[locale], lang: locale },
    { label: locale === "am" ? "የሥራ አሰራር" : "Work arrangement", value: entry.workplace_type && workplaceTypes[entry.workplace_type]?.[locale], lang: locale },
  ].filter(({ value }) => value);
  if (!facts.length) return null;

  return (
    <dl className="job-facts" lang={locale}>
      {facts.map(({ label, value, lang }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd lang={lang}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
