// Default text for every admin-editable block on the public site, in English and Amharic.
// Staff overrides are stored by the API; a missing override falls back to these defaults.

export type Locale = "en" | "am";
export type CopyBlock = { key: string; label: string; en: string; am: string; multiline?: boolean };
export type CopySection = { id: string; title: string; description: string; blocks: CopyBlock[] };

import { pageSections } from "./site-copy-pages";

const b = (key: string, label: string, en: string, am: string, multiline = false): CopyBlock => ({ key, label, en, am, multiline });

const homeServiceCards: [string, string, string, string, string][] = [
  ["custom-software", "Custom Software Development", "Scalable web, mobile and enterprise software solutions.", "ብጁ ሶፍትዌር ልማት", "ሊያድጉ የሚችሉ የድር፣ የሞባይል እና የድርጅት ሶፍትዌር መፍትሔዎች።"],
  ["artificial-intelligence", "Artificial Intelligence & Machine Learning", "AI-driven applications, automation and intelligent solutions.", "ሰው ሰራሽ አስተውሎት እና የማሽን ትምህርት", "በሰው ሰራሽ አስተውሎት የሚሠሩ መተግበሪያዎች፣ ራስ-ሰር አሠራሮች እና ብልህ መፍትሔዎች።"],
  ["cloud-devops", "Cloud Computing & DevOps", "Modern cloud infrastructure, CI/CD and reliable operations.", "የደመና ኮምፒውቲንግ እና DevOps", "ዘመናዊ የደመና መሠረተ ልማት፣ CI/CD እና አስተማማኝ አሠራር።"],
  ["cybersecurity", "Cybersecurity", "Secure, resilient and trusted digital systems.", "የሳይበር ደህንነት", "ደህንነታቸው የተጠበቀ፣ ጠንካራ እና ታማኝ ዲጂታል ሥርዓቶች።"],
  ["data-analytics", "Data Engineering & Analytics", "Turn data into actionable insights and business value.", "የመረጃ ምህንድስና እና ትንተና", "መረጃን ወደ ተግባራዊ ግንዛቤ እና የንግድ እሴት ይቀይሩ።"],
  ["digital-transformation", "Digital Transformation", "Modernize processes and accelerate your digital growth.", "ዲጂታል ለውጥ", "የሥራ ሂደቶችን ያዘምኑ እና ዲጂታል ዕድገትዎን ያፋጥኑ።"],
  ["it-consulting", "IT Consulting & Support", "Expert advice, system maintenance and technical support.", "የቴክኖሎጂ ምክር እና ድጋፍ", "የባለሙያ ምክር፣ የሥርዓት ጥገና እና ቴክኒካዊ ድጋፍ።"],
  ["product-design", "UI/UX & Product Engineering", "Human-centered, scalable and engaging digital products.", "የተጠቃሚ ተሞክሮ እና የምርት ምህንድስና", "ሰውን ማዕከል ያደረጉ፣ ሊያድጉ የሚችሉ እና ማራኪ ዲጂታል ምርቶች።"],
];

const servicesPageCards: [string, string, string, string, string][] = [
  ["custom-software", "Custom Software Development", "Build scalable, high-quality web, mobile, and enterprise software tailored to your business needs.", "ብጁ ሶፍትዌር ልማት", "ለንግድዎ ፍላጎት የተዘጋጁ ሊያድጉ የሚችሉ፣ ጥራት ያላቸው የድር፣ የሞባይል እና የድርጅት ሶፍትዌሮችን ይገንቡ።"],
  ["cloud-devops", "Cloud Solutions & DevOps", "Modern cloud infrastructure, automation, CI/CD, and reliable operations for greater performance and scalability.", "የደመና መፍትሔዎች እና DevOps", "ለተሻለ አፈጻጸምና ዕድገት ዘመናዊ የደመና መሠረተ ልማት፣ ራስ-ሰር አሠራር፣ CI/CD እና አስተማማኝ አሠራር።"],
  ["cybersecurity", "Cybersecurity", "Protect your data, systems, and users with security reviews, access management, and secure architecture.", "የሳይበር ደህንነት", "መረጃዎን፣ ሥርዓቶችዎን እና ተጠቃሚዎችዎን በደህንነት ግምገማ፣ በመዳረሻ ቁጥጥር እና ደህንነቱ በተጠበቀ ንድፍ ይጠብቁ።"],
  ["artificial-intelligence", "Artificial Intelligence & Data Analytics", "Use AI, machine learning, and analytics to gain insights, automate processes, and support better decisions.", "ሰው ሰራሽ አስተውሎት እና የመረጃ ትንተና", "ግንዛቤ ለማግኘት፣ ሂደቶችን ራስ-ሰር ለማድረግ እና የተሻሉ ውሳኔዎችን ለመደገፍ ሰው ሰራሽ አስተውሎትንና ትንተናን ይጠቀሙ።"],
  ["it-consulting", "IT Consulting & Support", "Get technical guidance on architecture, implementation, maintenance, and ongoing support.", "የቴክኖሎጂ ምክር እና ድጋፍ", "በሥርዓት ንድፍ፣ በትግበራ፣ በጥገና እና በቀጣይ ድጋፍ ላይ ቴክኒካዊ ምክር ያግኙ።"],
  ["digital-transformation", "Digital Transformation", "Modernize your operations, simplify processes, and improve how your teams work.", "ዲጂታል ለውጥ", "አሠራርዎን ያዘምኑ፣ ሂደቶችን ያቃልሉ እና የቡድኖችዎን የሥራ መንገድ ያሻሽሉ።"],
  ["data-analytics", "Data Engineering & Analytics", "Connect data sources and turn them into reliable reporting.", "የመረጃ ምህንድስና እና ትንተና", "የመረጃ ምንጮችን ያገናኙ እና ወደ አስተማማኝ ሪፖርቶች ይቀይሯቸው።"],
  ["product-design", "UI/UX & Product Engineering", "Design accessible, usable digital products around customer needs.", "የተጠቃሚ ተሞክሮ እና የምርት ምህንድስና", "በደንበኞች ፍላጎት ዙሪያ ተደራሽና ለአጠቃቀም ቀላል የሆኑ ዲጂታል ምርቶችን ይንደፉ።"],
];

const concepts: [string, string, string, string, string, string][] = [
  ["Timetable Generator", "Education", "An academic scheduling concept for universities and colleges.", "የጊዜ ሰሌዳ አዘጋጅ", "ትምህርት", "ለዩኒቨርሲቲዎችና ኮሌጆች የትምህርት መርሐ ግብር ማዘጋጃ ሀሳብ።"],
  ["AddisGo Platform", "Transportation", "An urban mobility concept for route planning, live tracking, and digital ticketing.", "አዲስጎ መድረክ", "ትራንስፖርት", "ለመስመር ዕቅድ፣ ለቀጥታ ክትትል እና ለዲጂታል ትኬት የከተማ ትራንስፖርት ሀሳብ።"],
  ["Document Intelligence", "Artificial Intelligence", "An AI concept for extracting information from documents and automating review.", "የሰነድ ብልህነት", "ሰው ሰራሽ አስተውሎት", "ከሰነዶች መረጃ ለማውጣት እና ግምገማን ራስ-ሰር ለማድረግ የሰው ሰራሽ አስተውሎት ሀሳብ።"],
];

export const deliveryStepDefaults: [string, string, string, string][] = [
  ["Discover", "We identify the problem, who it affects, and what the solution needs to achieve.", "መለየት", "ችግሩን፣ የሚመለከታቸውን እና መፍትሔው ምን ማሳካት እንዳለበት እንለያለን።"],
  ["Plan", "We agree on priorities, scope, and how to measure success before building.", "ማቀድ", "ከመገንባታችን በፊት በቅድሚያዎች፣ በወሰን እና ስኬትን በምንለካበት መንገድ ላይ እንስማማለን።"],
  ["Build & review", "We deliver in stages, test the work, and review progress with your team.", "መገንባትና መገምገም", "በደረጃ እናቀርባለን፣ ሥራውን እንፈትሻለን እና ሂደቱን ከቡድንዎ ጋር እንገመግማለን።"],
  ["Launch & support", "We prepare for release, hand over documentation, and agree on ongoing support.", "ማስጀመርና ድጋፍ", "ለሥራ ማስጀመር እንዘጋጃለን፣ ሰነዶችን እናስረክባለን እና በቀጣይ ድጋፍ ላይ እንስማማለን።"],
];

export const homeServiceSlugs = homeServiceCards.map(([slug]) => slug);
export const servicesFeaturedSlugs = servicesPageCards.slice(0, 6).map(([slug]) => slug);
export const servicesAdditionalSlugs = servicesPageCards.slice(6).map(([slug]) => slug);
export const conceptCount = concepts.length;

export const copySections: CopySection[] = [
  {
    id: "header-footer", title: "Header & footer", description: "Shown on every public page.",
    blocks: [
      b("header.tagline", "Header tagline", "Engineering the Digital Future.", "የዲጂታል ወደፊትን እንገነባለን።"),
      b("header.cta", "Header button", "Request a Project", "ፕሮጀክት ይጠይቁ"),
      b("footer.name", "Footer company name", "Sholit Technologies PLC", "ሾሊት ቴክኖሎጂስ ኃ.የተ.የግ.ማ."),
      b("footer.description", "Footer description", "Software engineering, AI, and secure digital platforms.", "የሶፍትዌር ምህንድስና፣ የሰው ሰራሽ አስተውሎት እና ደህንነታቸው የተጠበቀ ዲጂታል መድረኮች።", true),
      b("footer.explore", "Footer column: Explore", "Explore", "ያስሱ"),
      b("footer.company", "Footer column: Company", "Company", "ድርጅቱ"),
      b("footer.contact", "Footer column: Get in touch", "Get in Touch", "ያግኙን"),
    ],
  },
  {
    id: "home-hero", title: "Homepage: hero", description: "The first section visitors see.",
    blocks: [
      b("home.hero.label", "Label above the title", "Software • AI • Cloud", "ሶፍትዌር • AI • ደመና"),
      b("home.hero.title", "Title", "Software for a", "ሶፍትዌር ለ"),
      b("home.hero.highlight", "Highlighted end of title", "smarter future.", "ብልህ ወደፊት።"),
      b("home.hero.lead", "Introduction", "We build web and mobile apps, AI tools, and secure cloud platforms for your business.", "ለንግድዎ የድርና የሞባይል መተግበሪያዎች፣ የAI መሣሪያዎች እና ደህንነቱ የተጠበቀ የደመና መድረኮችን እንገነባለን።", true),
      b("home.hero.primary", "Main button", "Discuss Your Project", "ፕሮጀክትዎን ተወያዩ"),
      b("home.hero.secondary", "Second button", "View Our Work", "የሠራናቸውን ሥራዎች ይመልከቱ"),
      b("home.hero.featured.1", "Featured capability 1", "Web & Mobile Apps", "የድር እና የሞባይል መተግበሪያዎች"),
      b("home.hero.featured.2", "Featured capability 2", "AI Solutions", "የAI መፍትሔዎች"),
      b("home.hero.featured.3", "Featured capability 3", "Cloud Platforms", "የደመና መድረኮች"),
      b("home.trust.eyebrow", "Trust section eyebrow", "How we work", "እንዴት እንደምንሠራ"),
      b("home.trust.title", "Trust section title", "A clear, secure and collaborative engagement", "ግልጽ፣ ደህንነቱ የተጠበቀ እና ትብብር ያለው የሥራ ግንኙነት"),
      b("home.trust.1.title", "Trust point 1 title", "Built around your goals", "በግቦችዎ ዙሪያ የተገነባ"),
      b("home.trust.1.text", "Trust point 1 text", "We start with the real problem, intended users, and measurable outcomes.", "ከእውነተኛው ችግር፣ ከታሰበላቸው ተጠቃሚዎች እና ከሚለኩ ውጤቶች እንጀምራለን።"),
      b("home.trust.2.title", "Trust point 2 title", "Scope before build", "ከግንባታ በፊት የሥራ ወሰን"),
      b("home.trust.2.text", "Trust point 2 text", "Goals, priorities, assumptions, and ownership are agreed before implementation.", "ግቦች፣ ቅድሚያዎች፣ ግምቶች እና ተጠያቂነት ከትግበራ በፊት ይስማማሉ።"),
      b("home.trust.3.title", "Trust point 3 title", "Security by design", "ከንድፉ ጀምሮ ደህንነት"),
      b("home.trust.3.text", "Trust point 3 text", "Access, data protection, validation, and operational risks are considered throughout delivery.", "የመዳረሻ፣ የመረጃ ጥበቃ፣ ማረጋገጫ እና የአሠራር አደጋዎች በሙሉ ሂደት ይገመገማሉ።"),
      b("home.trust.4.title", "Trust point 4 title", "Transparent delivery", "ግልጽ የሥራ አቅርቦት"),
      b("home.trust.4.text", "Trust point 4 text", "Review progress in stages and make decisions with visible results and next steps.", "በደረጃ እድገቱን ይገምግሙ እና በግልጽ ውጤቶችና ቀጣይ እርምጃዎች ውሳኔ ያድርጉ።"),
    ],
  },
  {
    id: "home-services", title: "Homepage: services", description: "Service cards on the homepage. Hide a card to remove it.",
    blocks: [
      b("home.services.eyebrow", "Eyebrow", "Our Services", "አገልግሎቶቻችን"),
      b("home.services.title", "Title", "Comprehensive Technology Services", "ሁሉን አቀፍ የቴክኖሎጂ አገልግሎቶች"),
      b("home.services.intro", "Introduction", "Build a new product, improve how your team works, or modernize the systems you rely on.", "አዲስ ምርት ይገንቡ፣ የቡድንዎን የሥራ መንገድ ያሻሽሉ ወይም የሚጠቀሙባቸውን ሥርዓቶች ያዘምኑ።", true),
      b("home.services.link", "Services catalogue link", "Explore all services", "ሁሉንም አገልግሎቶች ያስሱ"),
      ...homeServiceCards.flatMap(([slug, title, description, titleAm, descriptionAm]) => [
        b(`home.service.${slug}.title`, `${title}: title`, title, titleAm),
        b(`home.service.${slug}.text`, `${title}: description`, description, descriptionAm, true),
      ]),
    ],
  },
  {
    id: "home-work", title: "Homepage: projects and delivery", description: "Project concepts and how Sholit delivers.",
    blocks: [
      b("home.work.title", "Projects title", "See what we could build together", "በጋራ ምን መገንባት እንደምንችል ይመልከቱ"),
      b("home.work.intro", "Projects introduction", "Explore solution concepts for real operational challenges.", "ለእውነተኛ የሥራ ተግዳሮቶች የቀረቡ የመፍትሔ ሀሳቦችን ያስሱ።", true),
      b("home.work.link", "Projects link", "Explore projects", "ፕሮጀክቶችን ያስሱ"),
      ...concepts.flatMap(([title, sector, summary, titleAm, sectorAm, summaryAm], index) => [
        b(`home.concept.${index + 1}.title`, `Concept ${index + 1}: title`, title, titleAm),
        b(`home.concept.${index + 1}.sector`, `Concept ${index + 1}: sector`, `${sector} concept`, `የ${sectorAm} ሀሳብ`),
        b(`home.concept.${index + 1}.text`, `Concept ${index + 1}: summary`, summary, summaryAm, true),
      ]),
      b("home.delivery.title", "Delivery title", "How we deliver a project", "ፕሮጀክትን እንዴት እንደምናቀርብ"),
      b("home.delivery.intro", "Delivery introduction", "See what to expect from the first conversation through launch.", "ከመጀመሪያው ውይይት እስከ ሥራ ማስጀመር ምን እንደሚጠብቁ ይመልከቱ።", true),
    ],
  },
  {
    id: "delivery-steps", title: "Delivery steps", description: "Shown on the homepage and the Services page.",
    blocks: deliveryStepDefaults.flatMap(([title, description, titleAm, descriptionAm], index) => [
      b(`delivery.${index + 1}.title`, `Step ${index + 1}: title`, title, titleAm),
      b(`delivery.${index + 1}.text`, `Step ${index + 1}: description`, description, descriptionAm, true),
    ]),
  },
  {
    id: "home-about", title: "Homepage: about and call to action", description: "Company summary, vision, mission and the closing call to action.",
    blocks: [
      b("home.about.eyebrow", "Eyebrow", "About Us", "ስለ እኛ"),
      b("home.about.title", "Title", "A Technology Partner for a Digital World", "ለዲጂታል ዓለም የቴክኖሎጂ አጋር"),
      b("home.about.body", "Company summary", "Sholit Technologies PLC is a forward-thinking technology company focused on engineering intelligent, secure and scalable digital solutions that help organizations innovate, grow and succeed in an increasingly connected world.", "ሾሊት ቴክኖሎጂስ ድርጅቶች እየተሳሰረ በሚሄደው ዓለም ውስጥ እንዲፈጥሩ፣ እንዲያድጉ እና እንዲሳካላቸው የሚያግዙ ብልህ፣ ደህንነታቸው የተጠበቀ እና ሊያድጉ የሚችሉ ዲጂታል መፍትሔዎችን በመገንባት ላይ ያተኮረ ወደፊት አሳቢ የቴክኖሎጂ ድርጅት ነው።", true),
      b("home.about.vision.title", "Vision title", "Our Vision", "ራዕያችን"),
      b("home.about.vision.text", "Vision", "To become a trusted technology partner that drives sustainable digital transformation.", "ዘላቂ ዲጂታል ለውጥን የሚያንቀሳቅስ ታማኝ የቴክኖሎጂ አጋር መሆን።", true),
      b("home.about.mission.title", "Mission title", "Our Mission", "ተልዕኳችን"),
      b("home.about.mission.text", "Mission", "To design and deliver reliable, secure and scalable technology solutions that create lasting value.", "ዘላቂ እሴት የሚፈጥሩ አስተማማኝ፣ ደህንነታቸው የተጠበቀ እና ሊያድጉ የሚችሉ የቴክኖሎጂ መፍትሔዎችን መንደፍ እና ማቅረብ።", true),
      b("home.cta.title", "Call to action title", "Turn your next idea into a practical digital solution", "ቀጣዩን ሀሳብዎን ወደ ተግባራዊ ዲጂታል መፍትሔ ይቀይሩ"),
      b("home.cta.text", "Call to action text", "Start with a focused conversation about your goals, users, timeline, and technical requirements.", "ስለ ግቦችዎ፣ ተጠቃሚዎችዎ፣ የጊዜ ሰሌዳዎ እና ቴክኒካዊ መስፈርቶችዎ በተተኮሰ ውይይት ይጀምሩ።", true),
      b("home.cta.button", "Call to action button", "Schedule a Project Conversation", "የፕሮጀክት ውይይት ያስይዙ"),
    ],
  },
  {
    id: "services-page", title: "Services page", description: "The Services page hero, service cards and process.",
    blocks: [
      b("services.hero.title", "Title", "Our", "የእኛ"),
      b("services.hero.highlight", "Highlighted title word", "Services", "አገልግሎቶች"),
      b("services.hero.intro", "Introduction", "End-to-end technology services that help organizations innovate, operate efficiently, and achieve sustainable growth in the digital era.", "ድርጅቶች በዲጂታሉ ዘመን እንዲፈጥሩ፣ በብቃት እንዲሠሩ እና ዘላቂ ዕድገት እንዲያስመዘግቡ የሚያግዙ ከጫፍ እስከ ጫፍ የቴክኖሎጂ አገልግሎቶች።", true),
      b("services.hero.primary", "Main button", "Get a Free Consultation", "ነፃ ምክክር ያግኙ"),
      b("services.hero.secondary", "Second button", "Our Process", "የሥራ ሂደታችን"),
      b("services.benefit.1", "Benefit 1", "Expert Team", "ባለሙያ ቡድን"),
      b("services.benefit.2", "Benefit 2", "Reliable & Secure", "አስተማማኝ እና ደህንነቱ የተጠበቀ"),
      b("services.benefit.3", "Benefit 3", "Scalable Solutions", "ሊያድጉ የሚችሉ መፍትሔዎች"),
      b("services.catalog.eyebrow", "Catalog eyebrow", "What We Offer", "የምናቀርበው"),
      b("services.catalog.title", "Catalog title", "Comprehensive Technology Services", "ሁሉን አቀፍ የቴክኖሎጂ አገልግሎቶች"),
      b("services.catalog.intro", "Catalog introduction", "We design, build, and deliver intelligent, secure, and scalable digital solutions for businesses, institutions, and enterprises.", "ለንግዶች፣ ለተቋማት እና ለድርጅቶች ብልህ፣ ደህንነታቸው የተጠበቀ እና ሊያድጉ የሚችሉ ዲጂታል መፍትሔዎችን እንነድፋለን፣ እንገነባለን እና እናቀርባለን።", true),
      ...servicesPageCards.flatMap(([slug, title, description, titleAm, descriptionAm]) => [
        b(`services.card.${slug}.title`, `${title}: title`, title, titleAm),
        b(`services.card.${slug}.text`, `${title}: description`, description, descriptionAm, true),
      ]),
      b("services.process.title", "Process title", "Our Process", "የሥራ ሂደታችን"),
    ],
  },
  ...pageSections,
];

export const copyDefaults: Record<string, CopyBlock> = Object.fromEntries(copySections.flatMap((section) => section.blocks.map((block) => [block.key, block])));

export type CopyOverride = { key: string; text_en: string | null; text_am: string | null; hidden: boolean };

/** Resolve a block for a locale; returns null when staff have hidden it. */
export function resolveCopy(overrides: Map<string, CopyOverride>, key: string, locale: Locale): string | null {
  const block = copyDefaults[key];
  const override = overrides.get(key);
  if (override?.hidden) return null;
  const custom = locale === "am" ? override?.text_am : override?.text_en;
  return custom ?? (block ? block[locale] : key);
}

/** Split a one-item-per-line block into its non-empty lines. */
export function copyLines(text: string | null): string[] {
  return text ? text.split("\n").map((line) => line.trim()).filter(Boolean) : [];
}
