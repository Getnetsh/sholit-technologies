// Editable text for the inner public pages (About, Contact, Solutions, service pages and more).
// Combined with the homepage sections in site-copy.ts; each block has English and Amharic defaults.
import type { CopyBlock, CopySection } from "./site-copy";

const b = (key: string, label: string, en: string, am: string, multiline = false): CopyBlock => ({ key, label, en, am, multiline });

export const solutionAreaDefaults: [string, string, string, string, string, string][] = [
  ["layers", "digital-transformation", "Enterprise Systems", "Connect workflows, records, and reporting in one place.", "የድርጅት ሥርዓቶች", "የሥራ ሂደቶችን፣ መዛግብትን እና ሪፖርቶችን በአንድ ቦታ ያገናኙ።"],
  ["bus", "custom-software", "Transportation & Logistics", "Plan platforms for tracking, dispatch, and operational visibility.", "ትራንስፖርት እና ሎጂስቲክስ", "ለክትትል፣ ለስምሪት እና ለሥራ ግልጽነት የሚያገለግሉ መድረኮችን ያቅዱ።"],
  ["book", "product-design", "Educational Technology", "Design tools for learning, assessment, and academic operations.", "የትምህርት ቴክኖሎጂ", "ለመማር፣ ለምዘና እና ለትምህርት አስተዳደር የሚያገለግሉ መሣሪያዎችን ይንደፉ።"],
  ["heart", "cybersecurity", "Healthcare Technology", "Explore platforms for appointments and secure record handling.", "የጤና ቴክኖሎጂ", "ለቀጠሮ አያያዝ እና ደህንነቱ ለተጠበቀ የመዝገብ አያያዝ የሚሆኑ መድረኮችን ያስሱ።"],
  ["data", "data-analytics", "Financial Technology", "Plan secure workflows for financial records and reporting.", "የፋይናንስ ቴክኖሎጂ", "ለፋይናንስ መዛግብት እና ሪፖርቶች ደህንነቱ የተጠበቀ የሥራ ሂደት ያቅዱ።"],
  ["screen", "custom-software", "Government Digital Services", "Build accessible digital services and connect agency workflows.", "የመንግሥት ዲጂታል አገልግሎቶች", "ተደራሽ ዲጂታል አገልግሎቶችን ይገንቡ እና የተቋማትን የሥራ ሂደቶች ያገናኙ።"],
];

const serviceDetails: [string, string, string, string, string, string, string][] = [
  ["custom-software", "Custom software", "Build web, mobile, and enterprise applications around the way your organization works.", "Web and mobile applications\nEnterprise software and SaaS\nAPI development and integration",
    "ብጁ ሶፍትዌር", "ከድርጅትዎ የሥራ መንገድ ጋር የሚስማሙ የድር፣ የሞባይል እና የድርጅት መተግበሪያዎችን ይገንቡ።", "የድር እና የሞባይል መተግበሪያዎች\nየድርጅት ሶፍትዌር እና SaaS\nየAPI ልማት እና ትስስር"],
  ["artificial-intelligence", "Artificial intelligence", "Use AI to automate repeatable work, find answers in your data, and support better decisions.", "Generative AI and language model integration\nRetrieval-augmented search\nPredictive analytics and automation",
    "ሰው ሰራሽ አስተውሎት", "ተደጋጋሚ ሥራዎችን ራስ-ሰር ለማድረግ፣ በመረጃዎ ውስጥ መልስ ለማግኘት እና የተሻሉ ውሳኔዎችን ለመደገፍ ሰው ሰራሽ አስተውሎትን ይጠቀሙ።", "የጄኔሬቲቭ AI እና የቋንቋ ሞዴል ትስስር\nበራስዎ መረጃ ላይ የተመሠረተ ብልህ ፍለጋ\nየትንበያ ትንተና እና ራስ-ሰር አሠራር"],
  ["cloud-devops", "Cloud & DevOps", "Deploy with confidence using automated delivery, cloud infrastructure, and monitoring.", "Cloud architecture and migration\nContinuous delivery and containerization\nMonitoring and observability",
    "የደመና አገልግሎት እና DevOps", "በራስ-ሰር ማሰማራት፣ በደመና መሠረተ ልማት እና በክትትል በእርግጠኝነት ያሰማሩ።", "የደመና ሥርዓት ንድፍ እና ፍልሰት\nቀጣይነት ያለው ማሰማራት እና ኮንቴይነሮች\nየሥርዓት ክትትል"],
  ["cybersecurity", "Cybersecurity", "Protect applications and data through secure architecture, access controls, and security reviews.", "Application security reviews\nIdentity and access management\nSecure architecture and data protection",
    "የሳይበር ደህንነት", "መተግበሪያዎችንና መረጃን ደህንነቱ በተጠበቀ ንድፍ፣ በመዳረሻ ቁጥጥር እና በደህንነት ግምገማ ይጠብቁ።", "የመተግበሪያ ደህንነት ግምገማ\nየማንነት እና የመዳረሻ ቁጥጥር\nደህንነቱ የተጠበቀ ንድፍ እና የመረጃ ጥበቃ"],
  ["data-analytics", "Data & analytics", "Connect data sources and give teams reliable dashboards and reporting.", "Data pipelines and database engineering\nBusiness intelligence\nDashboards and reporting",
    "የመረጃ ትንተና", "የመረጃ ምንጮችን ያገናኙ እና ለቡድኖች አስተማማኝ የክትትል ሰሌዳዎችንና ሪፖርቶችን ያቅርቡ።", "የመረጃ ፍሰቶች እና የመረጃ ቋት ምህንድስና\nየንግድ ብልህነት\nየክትትል ሰሌዳዎች እና ሪፖርቶች"],
  ["digital-transformation", "Digital transformation", "Modernize legacy systems and simplify workflows that slow your teams down.", "Workflow automation\nEnterprise modernization\nTechnology strategy",
    "ዲጂታል ለውጥ", "ነባር ሥርዓቶችን ያዘምኑ እና ቡድኖችዎን የሚያዘገዩ የሥራ ሂደቶችን ያቃልሉ።", "የሥራ ሂደት ራስ-ሰር አሠራር\nየድርጅት ሥርዓት ማዘመን\nየቴክኖሎጂ ስትራቴጂ"],
  ["it-consulting", "IT consulting", "Get technical guidance on architecture, technology decisions, maintenance, and support.", "Technical consulting\nSoftware architecture\nMaintenance and technical support",
    "የቴክኖሎጂ ምክር", "በሥርዓት ንድፍ፣ በቴክኖሎጂ ውሳኔዎች፣ በጥገና እና በድጋፍ ላይ ቴክኒካዊ ምክር ያግኙ።", "ቴክኒካዊ ምክር\nየሶፍትዌር ሥርዓት ንድፍ\nጥገና እና ቴክኒካዊ ድጋፍ"],
  ["product-design", "Product design", "Turn ideas into usable products through research, prototypes, and design systems.", "User research\nInteractive prototypes\nProduct design and design systems",
    "የምርት ንድፍ", "ሀሳቦችን በጥናት፣ በሙከራ ናሙናዎች እና በንድፍ ሥርዓቶች ለአጠቃቀም ቀላል ወደሆኑ ምርቶች ይቀይሩ።", "የተጠቃሚ ጥናት\nተግባቢ የሙከራ ናሙናዎች\nየምርት ንድፍ እና የንድፍ ሥርዓቶች"],
];

const aboutValues: [string, string, string][] = [
  ["bulb", "Innovation", "ፈጠራ"], ["shield", "Integrity", "ታማኝነት"], ["code", "Engineering Excellence", "የምህንድስና ልህቀት"],
  ["team", "Collaboration", "ትብብር"], ["support", "Customer Success", "የደንበኛ ስኬት"], ["lock", "Security", "ደህንነት"],
  ["growth", "Continuous Improvement", "ቀጣይነት ያለው መሻሻል"],
];

export const aboutValueIcons = aboutValues.map(([icon]) => icon);
export const founderCount = 2;
export const serviceDetailSlugs = serviceDetails.map(([slug]) => slug);

const pageIntro = (section: string, name: string, title: string, description: string, titleAm: string, descriptionAm: string) => [
  b(`page.${section}.title`, `${name} page: title`, title, titleAm),
  b(`page.${section}.description`, `${name} page: introduction`, description, descriptionAm, true),
];

export const pageSections: CopySection[] = [
  {
    id: "about-page", title: "About page", description: "Hero, mission and vision, values and the closing call to action.",
    blocks: [
      b("about.pill", "Label above the title", "About Sholit Technologies PLC", "ስለ ሾሊት ቴክኖሎጂስ"),
      b("about.hero.title", "Title, first line", "A Technology Partner", "ለዲጂታል ዓለም"),
      b("about.hero.title2", "Title, second line", "for a Digital World", "የቴክኖሎጂ አጋር"),
      b("about.hero.lead", "Introduction", "We are a forward-thinking technology company delivering intelligent, secure, and scalable digital solutions that help businesses innovate, grow, and succeed.", "ንግዶች እንዲፈጥሩ፣ እንዲያድጉ እና እንዲሳካላቸው የሚያግዙ ብልህ፣ ደህንነታቸው የተጠበቀ እና ሊያድጉ የሚችሉ ዲጂታል መፍትሔዎችን የምናቀርብ ወደፊት አሳቢ የቴክኖሎጂ ድርጅት ነን።", true),
      b("about.hero.primary", "Main button", "Our Services", "አገልግሎቶቻችን"),
      b("about.hero.secondary", "Second button", "Meet Our Founders", "መሥራቾቻችንን ይወቁ"),
      b("about.mission.title", "Mission title", "Our Mission", "ተልዕኳችን"),
      b("about.mission.text", "Mission", "To design and deliver reliable, secure and scalable technology solutions that solve real-world challenges and create lasting value.", "እውነተኛ ተግዳሮቶችን የሚፈቱ እና ዘላቂ እሴት የሚፈጥሩ አስተማማኝ፣ ደህንነታቸው የተጠበቀ እና ሊያድጉ የሚችሉ የቴክኖሎጂ መፍትሔዎችን መንደፍ እና ማቅረብ።", true),
      b("about.vision.title", "Vision title", "Our Vision", "ራዕያችን"),
      b("about.vision.text", "Vision", "To become a trusted technology partner that drives sustainable digital transformation through innovation, intelligent engineering and world-class digital solutions.", "በፈጠራ፣ በብልህ ምህንድስና እና በዓለም አቀፍ ደረጃ ዲጂታል መፍትሔዎች ዘላቂ ዲጂታል ለውጥን የሚያንቀሳቅስ ታማኝ የቴክኖሎጂ አጋር መሆን።", true),
      b("about.who.eyebrow", "Who we are: eyebrow", "Who We Are", "ማንነታችን"),
      b("about.who.title", "Who we are: title", "Sholit Technologies PLC", "ሾሊት ቴክኖሎጂስ ኃ.የተ.የግ.ማ."),
      b("about.who.text", "Who we are: text", "We bring software engineering, artificial intelligence, and cloud technologies together to build solutions around the needs of organizations.", "የሶፍትዌር ምህንድስናን፣ ሰው ሰራሽ አስተውሎትን እና የደመና ቴክኖሎጂዎችን በማጣመር በድርጅቶች ፍላጎት ዙሪያ መፍትሔዎችን እንገነባለን።", true),
      b("about.who.link", "Who we are: button", "Explore Our Technologies", "ቴክኖሎጂዎቻችንን ያስሱ"),
      b("about.fact.1", "Fact 1 label", "Service areas", "የአገልግሎት ዘርፎች"),
      b("about.fact.2", "Fact 2 label", "Founders", "መሥራቾች"),
      b("about.fact.3", "Fact 3 label", "Website languages", "የድር ጣቢያ ቋንቋዎች"),
      b("about.fact.4.value", "Fact 4 value", "Secure", "ደህንነት"),
      b("about.fact.4", "Fact 4 label", "By design", "ከንድፉ ጀምሮ"),
      b("about.values.title", "Values title", "Our Core Values", "ዋና እሴቶቻችን"),
      b("about.values.intro", "Values introduction", "The principles that guide how we build solutions, work with our clients, and grow as a company.", "መፍትሔዎችን የምንገነባበትን፣ ከደንበኞቻችን ጋር የምንሠራበትን እና እንደ ድርጅት የምናድግበትን መንገድ የሚመሩ መርሆዎች።", true),
      ...aboutValues.map(([, en, am], index) => b(`about.value.${index + 1}`, `Value ${index + 1}`, en, am)),
      b("about.leadership.eyebrow", "Leadership eyebrow", "Our Leadership", "አመራራችን"),
      b("about.leadership.title", "Leadership title", "Meet Our Founders", "መሥራቾቻችንን ይወቁ"),
      b("about.leadership.intro", "Leadership introduction", "The people behind Sholit.", "ከሾሊት ጀርባ ያሉት ሰዎች።", true),
      b("about.cta.title", "Call to action title", "Let’s Build the Next Generation of Digital Solutions", "ቀጣዩን ትውልድ ዲጂታል መፍትሔዎች አብረን እንገንባ"),
      b("about.cta.text", "Call to action text", "Partner with Sholit Technologies PLC to turn your ideas into secure, scalable, and high-impact technology solutions.", "ሀሳቦችዎን ደህንነታቸው ወደተጠበቀ፣ ሊያድጉ ወደሚችሉ እና ከፍተኛ ተፅዕኖ ወዳላቸው የቴክኖሎጂ መፍትሔዎች ለመቀየር ከሾሊት ቴክኖሎጂስ ጋር ይሥሩ።", true),
      b("about.cta.button", "Call to action button", "Start Your Project", "ፕሮጀክትዎን ይጀምሩ"),
    ],
  },
  {
    id: "leadership", title: "Founders and Leadership page", description: "Founder names and roles appear on the About and Leadership pages.",
    blocks: [
      ...pageIntro("leadership", "Leadership", "Our Leadership", "Meet the founders behind Sholit Technologies PLC.", "አመራራችን", "ከሾሊት ቴክኖሎጂስ በስተጀርባ ያሉትን መሥራቾች ይወቁ።"),
      b("founder.1.name", "Founder 1: name", "Zinaw Shiferaw", "ዚናው ሽፈራው"),
      b("founder.1.role", "Founder 1: role", "Founder & Senior Software Engineer", "መሥራች እና ከፍተኛ የሶፍትዌር መሐንዲስ"),
      b("founder.2.name", "Founder 2: name", "Getnet Shiferaw", "ጌትነት ሽፈራው"),
      b("founder.2.role", "Founder 2: role", "Co-Founder & Software Engineer", "አብሮ መሥራች እና የሶፍትዌር መሐንዲስ"),
    ],
  },
  {
    id: "contact-page", title: "Contact page", description: "Hero, contact details labels, channels and the message form heading.",
    blocks: [
      b("contact.pill", "Label above the title", "Get in Touch", "ያግኙን"),
      b("contact.title", "Title", "Contact", "እኛን"),
      b("contact.highlight", "Highlighted title word", "Us", "ያግኙ"),
      b("contact.lead", "Introduction", "Have a question, a project idea, or need a technology partner? We’d love to hear from you. Our team is ready to help you turn your ideas into real digital solutions.", "ጥያቄ፣ የፕሮጀክት ሀሳብ አለዎት ወይስ የቴክኖሎጂ አጋር ይፈልጋሉ? ከእርስዎ መስማት እንፈልጋለን። ቡድናችን ሀሳቦችዎን ወደ እውነተኛ ዲጂታል መፍትሔዎች እንዲቀይሩ ለማገዝ ዝግጁ ነው።", true),
      b("contact.highlight.1.title", "Highlight 1: title", "Quick Response", "ፈጣን ምላሽ"),
      b("contact.highlight.1.text", "Highlight 1: text", "We reply as soon as possible.", "በተቻለ ፍጥነት ምላሽ እንሰጣለን።"),
      b("contact.highlight.2.title", "Highlight 2: title", "Project Support", "የፕሮጀክት ድጋፍ"),
      b("contact.highlight.2.text", "Highlight 2: text", "From idea to implementation.", "ከሀሳብ እስከ ትግበራ።"),
      b("contact.highlight.3.title", "Highlight 3: title", "Expert Team", "ባለሙያ ቡድን"),
      b("contact.highlight.3.text", "Highlight 3: text", "Talk to our technology team.", "ከቴክኖሎጂ ቡድናችን ጋር ይነጋገሩ።"),
      b("contact.info.title", "Contact information title", "Our Contact Information", "የመገኛ መረጃችን"),
      b("contact.label.location", "Label: office location", "Office Location", "የቢሮ አድራሻ"),
      b("contact.label.email", "Label: email", "Email", "ኢሜይል"),
      b("contact.label.phone", "Label: phone", "Phone", "ስልክ"),
      b("contact.label.hours", "Label: working hours", "Working Hours", "የሥራ ሰዓት"),
      b("contact.channel.1.title", "Channel 1: title", "General inquiries", "አጠቃላይ ጥያቄዎች"),
      b("contact.channel.1.text", "Channel 1: text", "Send us a message about services or support.", "ስለ አገልግሎቶች ወይም ድጋፍ መልዕክት ይላኩልን።"),
      b("contact.channel.2.title", "Channel 2: title", "Project inquiries", "የፕሮጀክት ጥያቄዎች"),
      b("contact.channel.2.text", "Channel 2: text", "Share your requirements, budget, and timeline.", "መስፈርቶችዎን፣ በጀትዎን እና የጊዜ ሰሌዳዎን ያጋሩን።"),
      b("contact.channel.3.title", "Channel 3: title", "Explore our services", "አገልግሎቶቻችንን ያስሱ"),
      b("contact.channel.3.text", "Channel 3: text", "Find the right expertise for your project.", "ለፕሮጀክትዎ ትክክለኛውን ሙያ ያግኙ።"),
      b("contact.privacy.title", "Privacy title", "How we use your details", "መረጃዎን እንዴት እንደምንጠቀም"),
      b("contact.privacy.text", "Privacy text", "Sholit stores the details you submit so staff can review your inquiry and contact you about it.", "ሠራተኞቻችን ጥያቄዎን እንዲገመግሙ እና እንዲያገኙዎት ሾሊት የሚያስገቡትን መረጃ ያስቀምጣል።", true),
      b("contact.form.title", "Form title", "Send Us a Message", "መልዕክት ይላኩልን"),
      b("contact.form.text", "Form introduction", "Fill out the form below and we’ll get back to you.", "ከታች ያለውን ቅጽ ይሙሉ፤ በቅርቡ እናገኝዎታለን።"),
    ],
  },
  {
    id: "solutions-page", title: "Solutions page", description: "Industry solution cards. Hide a card to remove it.",
    blocks: [
      ...pageIntro("solutions", "Solutions", "Our Solutions", "Explore customizable technology solutions for key industries.", "መፍትሔዎቻችን", "ለቁልፍ ዘርፎች ሊበጁ የሚችሉ የቴክኖሎጂ መፍትሔዎችን ያስሱ።"),
      b("solutions.heading", "Cards heading", "Proposed solutions", "የቀረቡ መፍትሔዎች"),
      ...solutionAreaDefaults.flatMap(([, , title, text, titleAm, textAm], index) => [
        b(`solution.${index + 1}.title`, `Solution ${index + 1}: title`, title, titleAm),
        b(`solution.${index + 1}.text`, `Solution ${index + 1}: description`, text, textAm, true),
      ]),
      b("solutions.link", "Card link", "Explore relevant services", "ተዛማጅ አገልግሎቶችን ያስሱ"),
      b("solutions.button", "Button", "Discuss a solution", "ስለ መፍትሔ ይወያዩ"),
    ],
  },
  {
    id: "service-pages", title: "Individual service pages", description: "The page for each service. Put each offering on its own line.",
    blocks: [
      b("servicedetail.offer", "“What we offer” heading", "What we offer", "የምናቀርበው"),
      b("servicedetail.cta.title", "Side panel title", "Discuss a project", "ስለ ፕሮጀክት ይወያዩ"),
      b("servicedetail.cta.text", "Side panel text", "Tell us what you want to improve, what’s in place today, and any deadlines or constraints.", "ምን ማሻሻል እንደሚፈልጉ፣ አሁን ያለውን ሁኔታ እና ማንኛውንም የጊዜ ገደብ ወይም ውስንነት ይንገሩን።", true),
      b("servicedetail.cta.button", "Side panel button", "Start your project", "ፕሮጀክትዎን ይጀምሩ"),
      b("servicedetail.process", "Process link", "See how we deliver projects", "ፕሮጀክቶችን እንዴት እንደምናቀርብ ይመልከቱ"),
      ...serviceDetails.flatMap(([slug, name, description, offerings, nameAm, descriptionAm, offeringsAm]) => [
        b(`service.${slug}.name`, `${name}: name`, name, nameAm),
        b(`service.${slug}.description`, `${name}: description`, description, descriptionAm, true),
        b(`service.${slug}.offerings`, `${name}: offerings (one per line)`, offerings, offeringsAm, true),
      ]),
    ],
  },
  {
    id: "other-pages", title: "Technologies, Careers, Request a Project and Assistant", description: "Page titles, introductions and supporting text.",
    blocks: [
      ...pageIntro("technologies", "Technologies", "Technologies", "Explore the technologies used to build this website.", "ቴክኖሎጂዎች", "ይህን ድር ጣቢያ ለመገንባት የተጠቀምንባቸውን ቴክኖሎጂዎች ያስሱ።"),
      b("technologies.list", "Technologies list (one per line)", "Next.js, React, and TypeScript\nPython and FastAPI\nSQLAlchemy and PostgreSQL support", "Next.js፣ React እና TypeScript\nPython እና FastAPI\nSQLAlchemy እና PostgreSQL", true),
      ...pageIntro("careers", "Careers", "Careers at Sholit", "Build your career with a team that engineers the digital future.", "የሥራ ዕድሎች በሾሊት", "የዲጂታል ወደፊትን ከሚገነባ ቡድን ጋር የሥራ ዘመንዎን ይገንቡ።"),
      b("careers.search.label", "Careers search label", "Search jobs", "ሥራ ይፈልጉ"),
      b("careers.search.placeholder", "Careers search placeholder", "Search for a job (e.g. Software Engineer)", "ሥራ ይፈልጉ (ለምሳሌ፦ የሶፍትዌር መሐንዲስ)"),
      b("careers.empty", "No open positions message", "There are no advertised positions at this time.", "በአሁኑ ጊዜ የተለጠፉ ክፍት የሥራ መደቦች የሉም።"),
      ...pageIntro("request-a-project", "Request a Project", "Request a Project", "Tell us about your idea, goals, and delivery expectations.", "ፕሮጀክት ይጠይቁ", "ስለ ሀሳብዎ፣ ግቦችዎ እና የሚጠብቁት ውጤት ይንገሩን።"),
      b("project.aside.title", "Side panel title", "What to include", "ምን ማካተት እንዳለብዎ"),
      b("project.aside.list", "Side panel list (one per line)", "The result you want to achieve and who will use the solution.\nAny systems, data, or processes the solution needs to work with.\nA target date or budget range, if you know it.", "ሊያሳኩት የሚፈልጉት ውጤት እና መፍትሔውን የሚጠቀሙት ሰዎች።\nመፍትሔው አብሮ መሥራት ያለበት ማንኛውም ሥርዓት፣ መረጃ ወይም ሂደት።\nየሚያውቁት ከሆነ የታለመ ቀን ወይም የበጀት መጠን።", true),
      b("project.aside.next.title", "After-submit title", "What happens after you submit?", "ከላኩ በኋላ ምን ይከሰታል?"),
      b("project.aside.next.text", "After-submit text", "You’ll receive a reference number. We’ll use the details you share to follow up about scope and next steps.", "የማጣቀሻ ቁጥር ይደርስዎታል። ስለ ሥራው ወሰን እና ቀጣይ እርምጃዎች ለመከታተል ያጋሩንን መረጃ እንጠቀማለን።", true),
      b("project.aside.contact", "Contact link", "Have a general question? Contact us", "አጠቃላይ ጥያቄ አለዎት? ያግኙን"),
      ...pageIntro("assistant", "Assistant", "Sholit Assistant", "Ask about Sholit services or how to start a project. Keep personal details and confidential information out of your question.", "የሾሊት ረዳት", "ስለ ሾሊት አገልግሎቶች ወይም ፕሮጀክት እንዴት እንደሚጀምሩ ይጠይቁ። የግል ወይም ሚስጥራዊ መረጃ በጥያቄዎ ውስጥ አያስገቡ።"),
    ],
  },
  {
    id: "projects-insights-products", title: "Projects, Insights and Products pages", description: "Page heroes and introductions.",
    blocks: [
      b("projects.pill", "Projects: label", "Our Projects & Portfolio", "ፕሮጀክቶቻችን"),
      b("projects.title", "Projects: title", "Real-World Solutions That", "ተፅዕኖ የሚፈጥሩ"),
      b("projects.highlight", "Projects: highlighted title end", "Create Impact", "ተግባራዊ መፍትሔዎች"),
      b("projects.lead", "Projects: introduction", "Explore how software, data, and cloud platforms can solve business challenges and support digital transformation.", "ሶፍትዌር፣ መረጃ እና የደመና መድረኮች የንግድ ተግዳሮቶችን እንዴት እንደሚፈቱ እና ዲጂታል ለውጥን እንደሚደግፉ ያስሱ።", true),
      b("projects.capability.1", "Projects: capability 1", "Custom Solutions", "ብጁ መፍትሔዎች"),
      b("projects.capability.2", "Projects: capability 2", "Modern Technologies", "ዘመናዊ ቴክኖሎጂዎች"),
      b("projects.capability.3", "Projects: capability 3", "Real Business Needs", "እውነተኛ የንግድ ፍላጎቶች"),
      b("insights.pill", "Insights: label", "Blog & Insights", "ጽሑፎችና ማስተዋሎች"),
      b("insights.title", "Insights: title", "Blog & Insights", "ጽሑፎችና ማስተዋሎች"),
      b("insights.lead", "Insights: introduction", "Explore technical articles and practical guides on software engineering, AI, cloud, cybersecurity, and digital transformation.", "ስለ ሶፍትዌር ምህንድስና፣ ሰው ሰራሽ አስተውሎት፣ ደመና፣ የሳይበር ደህንነት እና ዲጂታል ለውጥ የተጻፉ ቴክኒካዊ ጽሑፎችንና ተግባራዊ መመሪያዎችን ያስሱ።", true),
      b("insights.highlight.1", "Insights: highlight 1", "Technical Articles", "ቴክኒካዊ ጽሑፎች"),
      b("insights.highlight.2", "Insights: highlight 2", "Industry Insights", "የዘርፍ ማስተዋሎች"),
      b("insights.highlight.3", "Insights: highlight 3", "Engineering Guides", "የምህንድስና መመሪያዎች"),
      b("insights.suggest.title", "Insights: suggestion box title", "Have a topic in mind?", "የሚፈልጉት ርዕስ አለ?"),
      b("insights.suggest.text", "Insights: suggestion box text", "Tell us what you’d like Sholit to cover in a future guide.", "ሾሊት ወደፊት በሚያዘጋጀው መመሪያ ምን እንዲሸፍን እንደሚፈልጉ ይንገሩን።", true),
      b("insights.suggest.button", "Insights: suggestion box button", "Suggest a Topic", "ርዕስ ይጠቁሙ"),
      b("products.eyebrow", "Products: eyebrow", "Sholit ecosystem", "የሾሊት ሥነ-ምህዳር"),
      b("products.title", "Products: title", "Products", "ምርቶች"),
      b("products.intro", "Products: introduction", "Explore products across the Sholit ecosystem. Open a product’s landing page in a new tab or view its Sholit directory profile.", "በሾሊት ሥነ-ምህዳር ውስጥ ያሉ ምርቶችን ያስሱ። የምርቱን ድረ-ገጽ በአዲስ ትር ይክፈቱ ወይም በሾሊት ማውጫ ውስጥ ያለውን መግለጫ ይመልከቱ።", true),
    ],
  },
];
