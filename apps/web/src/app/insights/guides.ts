export const topics = [
  ["ai", "Artificial Intelligence", "chip"],
  ["software", "Software Engineering", "code"],
  ["cloud", "Cloud & DevOps", "cloud"],
  ["security", "Cybersecurity", "shield"],
  ["data", "Data & Analytics", "growth"],
  ["transformation", "Digital Transformation", "layers"],
] as const;

type Topic = typeof topics[number][0];
type GuideText = { title: string; summary: string; sections: [string, string][] };
export type Guide = GuideText & { slug: string; topic: Topic; am: GuideText };

export const guides: Guide[] = [
  {
    slug: "generative-ai-workflows", topic: "ai", title: "How Generative AI Can Improve Business Workflows",
    summary: "Choose a narrowly defined task, measure the result, and keep people in control of consequential decisions.",
    sections: [
      ["Start with a repeatable task", "Look for work with a clear input, a predictable output, and an existing reviewer. Drafting summaries from approved internal documents is a better first trial than asking an assistant to run a whole customer process. List the cases that should remain manual before the pilot begins."],
      ["Measure the whole workflow", "Create a small set of representative examples and ask reviewers to record errors, rework, and time spent. Compare the assisted and existing workflows using the same examples. Track whether the drafts actually save review time and whether mistakes are easy to catch."],
      ["Decide what can go live", "Define what data the tool may read and who can approve the output. Preserve the previous workflow during the pilot. Expand only after the team agrees on the failure thresholds and knows how to pause or roll back the assistant."],
    ],
    am: {
      title: "በጄኔሬቲቭ AI የንግድ ሥራ ሂደቶችን ማሻሻል",
      summary: "ግልጽ የሆነ አንድ ተግባር ይምረጡ፣ ውጤቱን ይለኩ፣ አስፈላጊ ውሳኔዎችንም በሰዎች ቁጥጥር ስር ያቆዩ።",
      sections: [
        ["ተደጋጋሚ ተግባር በመምረጥ ይጀምሩ", "ግልጽ ግብዓት፣ ሊገመት የሚችል ውጤት እና ውጤቱን የሚገመግም ሰው ያለውን ሥራ ይፈልጉ። ከተፈቀዱ የውስጥ ሰነዶች ማጠቃለያ ማዘጋጀት ለመጀመሪያ ሙከራ ከሙሉ የደንበኛ ሂደትን ለረዳት ከመስጠት ይልቅ የተሻለ ነው። ሙከራው ከመጀመሩ በፊት በእጅ መሠራት ያለባቸውን ሁኔታዎች ይዘርዝሩ።"],
        ["ሂደቱን በሙሉ ይለኩ", "ጥቂት ተወካይ ምሳሌዎችን ያዘጋጁ፤ ገምጋሚዎችም ስህተቶችን፣ ድጋሚ ሥራን እና የወሰደውን ጊዜ እንዲመዘግቡ ያድርጉ። የታገዘውንና ነባሩን ሂደት በተመሳሳይ ምሳሌዎች ያወዳድሩ። ረቂቆቹ የግምገማ ጊዜን በእርግጥ እንደቀነሱ እና ስህተቶችን በቀላሉ ማግኘት እንደሚቻል ይከታተሉ።"],
        ["ወደ ሥራ የሚገባውን ይወስኑ", "መሣሪያው ምን ዓይነት መረጃ ማንበብ እንደሚችል እና ውጤቱን ማን ማጽደቅ እንደሚችል ይግለጹ። በሙከራው ጊዜ የቀድሞውን ሂደት ያስቀጥሉ። ቡድኑ በስህተት መጠን ላይ ከተስማማና ረዳቱን እንዴት ማቆም ወይም ወደ ቀድሞው ሁኔታ መመለስ እንደሚቻል ካወቀ ብቻ ወደ ሰፊ አጠቃቀም ይሂዱ።"],
      ],
    },
  },
  {
    slug: "scalable-nextjs-applications", topic: "software", title: "Building Scalable Web Applications with Next.js",
    summary: "Set clear boundaries between routes, shared components, and business logic so a growing application stays maintainable.",
    sections: [
      ["Organize around user tasks", "Start with the routes users actually need. Keep the page responsible for assembling the view and put reusable business logic in code that can be tested without rendering the page. Let recurring patterns guide when you extract shared components."],
      ["Treat slow and empty states as part of the design", "Define what a page shows when data is loading, unavailable, or empty. Review the experience on smaller screens and slower connections. A useful fallback should tell users whether they can retry and how to continue."],
      ["Measure before adding complexity", "Choose one important user journey and measure its response time and error rate. Check database calls, large assets, and unnecessary client work before introducing additional caching or infrastructure. Recheck the same journey after each change."],
    ],
    am: {
      title: "በNext.js ሊያድጉ የሚችሉ የድር መተግበሪያዎችን መገንባት",
      summary: "መተግበሪያው እያደገ ሲሄድ ለማስተዳደር እንዲቀል በገጾች፣ በጋራ ክፍሎች እና በሥራ ሎጂክ መካከል ግልጽ ድንበሮችን ያበጁ።",
      sections: [
        ["በተጠቃሚዎች ተግባር ዙሪያ ያደራጁ", "ተጠቃሚዎች በእርግጥ የሚፈልጓቸውን ገጾች በመለየት ይጀምሩ። ገጹ እይታውን እንዲያዋቅር ያድርጉ፤ እንደገና ሊጠቀምበት የሚችል የሥራ ሎጂክን ግን ገጹን ሳያሳዩ በሙከራ ሊፈተሽ በሚችል ኮድ ውስጥ ያስቀምጡ። የጋራ ክፍሎችን መቼ ማውጣት እንዳለብዎ ተደጋጋሚ ንድፎችን ይመሩ።"],
        ["የመጫንና የባዶ ሁኔታዎችን እንደ ዲዛይን ክፍል ይውሰዱ", "መረጃ በሚጫንበት፣ በማይገኝበት ወይም ባዶ በሆነበት ጊዜ ገጹ ምን እንደሚያሳይ ይወስኑ። በትንንሽ ስክሪኖችና ዝግ ግንኙነቶች ላይ ያለውን ልምድ ይፈትሹ። ጠቃሚ የመተኪያ መልዕክት ተጠቃሚዎች እንደገና መሞከር እንደሚችሉ እና ቀጥሎ ምን ማድረግ እንዳለባቸው ይንገራቸው።"],
        ["ውስብስብነትን ከመጨመርዎ በፊት ይለኩ", "አስፈላጊ አንድ የተጠቃሚ ጉዞ ይምረጡና የምላሽ ጊዜውን እና የስህተት መጠኑን ይለኩ። ተጨማሪ መሸጎጫ ወይም መሠረተ ልማት ከማስገባትዎ በፊት የዳታቤዝ ጥሪዎችን፣ ትልልቅ ፋይሎችን እና አላስፈላጊ የክላይንት ሥራን ይመርምሩ። ከእያንዳንዱ ለውጥ በኋላ ያንኑ ጉዞ እንደገና ይለኩ።"],
      ],
    },
  },
  {
    slug: "practical-cicd", topic: "cloud", title: "A Practical Guide to CI/CD for Modern Teams",
    summary: "Build a pipeline that gives developers fast feedback and keeps releases recoverable.",
    sections: [
      ["Make checks predictable", "Run formatting checks, tests, and the production build from the same committed source. Keep the commands easy to run locally. Record what passed for each change so reviewers can identify failures without reproducing the entire pipeline."],
      ["Promote a tested build", "Give each build a traceable identifier. Use a staging environment to check settings and important user workflows before release. Keep production credentials out of build logs and limit which steps can use them."],
      ["Plan recovery before release", "Write down how to restore the previous build and who can authorize that action. Treat data migrations separately when their effects cannot be rolled back with the application code. Verify the recovery procedure in a test environment."],
    ],
    am: {
      title: "ለዘመናዊ ቡድኖች ተግባራዊ የCI/CD መመሪያ",
      summary: "ለገንቢዎች ፈጣን ግብረመልስ የሚሰጥና ልቀቶችን ወደ ቀድሞ ሁኔታ መመለስ የሚያስችል ፓይፕላይን ይገንቡ።",
      sections: [
        ["ፍተሻዎችን ተገማች ያድርጉ", "የቅርጸት ፍተሻዎችን፣ ሙከራዎችን እና የምርት ግንባታን ከተመሳሳይ የተመዘገበ ምንጭ ያሂዱ። ትዕዛዞቹን በአካባቢያዊ ማሽን ላይ በቀላሉ ሊሠሩ የሚችሉ ያድርጉ። ገምጋሚዎች ሙሉውን ፓይፕላይን ሳይደግሙ ችግሮችን እንዲያውቁ ለእያንዳንዱ ለውጥ የተሳኩትን ፍተሻዎች ይመዝግቡ።"],
        ["የተፈተሸውን ግንባታ ወደ ልቀት ያሳድጉ", "ለእያንዳንዱ ግንባታ ሊከታተል የሚችል መለያ ይስጡ። ከልቀት በፊት ቅንብሮችንና አስፈላጊ የተጠቃሚ ሂደቶችን በስቴጂንግ አካባቢ ይፈትሹ። የምርት ምስክርነቶችን ከግንባታ ሎጎች ያርቁ፤ እነሱን መጠቀም የሚችሉ ደረጃዎችንም ይገድቡ።"],
        ["ከልቀት በፊት መልሶ ማግኛን ያቅዱ", "ወደ ቀድሞው ግንባታ እንዴት መመለስ እንደሚቻልና ያንን ማን ማጽደቅ እንደሚችል ይጻፉ። ውጤታቸው ከመተግበሪያ ኮድ ጋር መመለስ በማይችልበት ጊዜ የዳታ ማይግሬሽኖችን ለይተው ይመልከቱ። የመልሶ ማግኛ ሂደቱን በሙከራ አካባቢ ያረጋግጡ።"],
      ],
    },
  },
  {
    slug: "application-security-basics", topic: "security", title: "Essential Security Practices for Modern Applications",
    summary: "Review what the application protects, limit access, and make security checks part of normal releases.",
    sections: [
      ["Map sensitive data and permissions", "List the data your application collects and who needs to act on it. Give people and services only the access necessary for their work. Review permissions when responsibilities change."],
      ["Validate at the boundary", "Validate data on the server and handle invalid input consistently. Keep credentials outside source control and record operational errors without copying personal data into logs. Make dependency review and security updates part of the normal release process."],
      ["Practice responding to issues", "Define where users and staff can report a problem and who triages it. Check that the team can restore a backup and rotate credentials when necessary. Document what happened and which follow-up actions reduce recurrence."],
    ],
    am: {
      title: "ለዘመናዊ መተግበሪያዎች ዋና የደህንነት ልምዶች",
      summary: "መተግበሪያው ምንን እንደሚጠብቅ ይመርምሩ፣ ፈቃዶችን ይገድቡ፣ የደህንነት ፍተሻዎችንም በመደበኛ ልቀቶች ውስጥ ያካትቱ።",
      sections: [
        ["ሚስጥራዊ መረጃንና ፈቃዶችን ይለዩ", "መተግበሪያዎ የሚሰበስበውን መረጃና በእሱ ላይ ማን መሥራት እንዳለበት ይዘርዝሩ። ለሰዎችና አገልግሎቶች ለሥራቸው የሚያስፈልገውን ብቻ የመድረስ ፈቃድ ይስጡ። ኃላፊነቶች ሲቀየሩ ፈቃዶችን እንደገና ይመርምሩ።"],
        ["በመግቢያ ድንበር ላይ ያረጋግጡ", "መረጃን በሰርቨር ላይ ያረጋግጡ፤ ልክ ያልሆነ ግብዓትንም በተመሳሳይ መንገድ ይያዙ። ምስክርነቶችን ከምንጭ ቁጥጥር ውጭ ያቆዩ፤ የግል መረጃን ወደ ሎጎች ሳይገለብጡ የሥራ ስህተቶችን ይመዝግቡ። የጥገኛ ጥቅሎችን መገምገምና የደህንነት ዝማኔዎችን በመደበኛ የልቀት ሂደት ውስጥ ያካትቱ።"],
        ["ለችግሮች ምላሽ መስጠትን ይለማመዱ", "ተጠቃሚዎችና ሠራተኞች ችግርን የት ማሳወቅ እንደሚችሉ እና ማን እንደሚመረምረው ይወስኑ። ቡድኑ ከተፈለገ ምትኬን መመለስና ምስክርነቶችን መቀየር እንደሚችል ያረጋግጡ። የተከሰተውንና ተመሳሳይ ችግር እንዳይደገም የሚያግዙ እርምጃዎችን ይመዝግቡ።"],
      ],
    },
  },
  {
    slug: "actionable-business-analytics", topic: "data", title: "Turning Data into Actionable Business Insights",
    summary: "Build reporting around the decisions people make and make the underlying definitions visible.",
    sections: [
      ["Choose a decision first", "Ask what action a person should take when a number changes. Agree on who owns the decision and how frequently the information needs to be refreshed. Build the smallest report that answers that question."],
      ["Make measures reproducible", "Write down the source, time period, and calculation for each measure. State how missing records and corrections are handled. Reconcile a few results with the source data before sharing the report."],
      ["Review whether the report helps", "Ask users which decisions changed after they started reviewing the dashboard. Correct unclear measures and remove charts no one uses. Keep an owner responsible for the reporting definitions as the business changes."],
    ],
    am: {
      title: "መረጃን ወደ ተግባራዊ የንግድ ግንዛቤ መቀየር",
      summary: "ሪፖርቶችን ሰዎች በሚወስዷቸው ውሳኔዎች ዙሪያ ይገንቡ፤ የመለኪያዎቹን ትርጉምም ግልጽ ያድርጉ።",
      sections: [
        ["መጀመሪያ ውሳኔን ይምረጡ", "ቁጥር ሲቀየር ሰው ምን እርምጃ መውሰድ እንዳለበት ይጠይቁ። ውሳኔውን ማን እንደሚመራና መረጃው ምን ያህል ጊዜ እንደሚዘመን ይስማሙ። ጥያቄውን የሚመልስ በጣም ቀላል ሪፖርት ይገንቡ።"],
        ["መለኪያዎችን እንደገና ሊደገሙ የሚችሉ ያድርጉ", "ለእያንዳንዱ መለኪያ ምንጩን፣ የጊዜ ክልሉንና ስሌቱን ይጻፉ። የጎደሉ መዝገቦችና ማስተካከያዎች እንዴት እንደሚያዙ ይግለጹ። ሪፖርቱን ከማጋራትዎ በፊት ጥቂት ውጤቶችን ከምንጭ መረጃው ጋር ያረጋግጡ።"],
        ["ሪፖርቱ እንደሚረዳ ይገምግሙ", "ዳሽቦርዱን ማየት ከጀመሩ በኋላ የትኞቹ ውሳኔዎች እንደተቀየሩ ተጠቃሚዎችን ይጠይቁ። ግልጽ ያልሆኑ መለኪያዎችን ያስተካክሉ፤ ማንም የማይጠቀምባቸውን ግራፎችም ያስወግዱ። ንግዱ ሲቀየር የሪፖርት ትርጉሞችን የሚመራ ኃላፊ ይመድቡ።"],
      ],
    },
  },
  {
    slug: "llm-applications-in-business", topic: "ai", title: "LLM Applications in Real-World Business",
    summary: "Evaluate language-model tools on real examples and define when they should defer to a person.",
    sections: [
      ["Match the task to the tool", "Start with text-heavy work such as drafting, classification, or searching approved material. Decide which information the tool may access and what it should do when input is incomplete. Require a human decision for work that can materially affect a person."],
      ["Build an evaluation set", "Collect examples of ordinary requests, ambiguous cases, and tasks the tool should decline. Define what a good answer includes, then review the same examples across changes. Record whether answers preserve key details and acknowledge uncertainty."],
      ["Keep the workflow observable", "Use feedback from reviewers to spot systematic errors. Give users a way to flag an answer and reach a person. Reassess the process when the tool, the source data, or the team’s needs change."],
    ],
    am: {
      title: "በእውነተኛ የንግድ ሥራ ውስጥ የLLM መተግበሪያዎች",
      summary: "የቋንቋ ሞዴል መሣሪያዎችን በእውነተኛ ምሳሌዎች ይገምግሙ፤ ወደ ሰው መመለስ ያለባቸውን ሁኔታዎችም ይወስኑ።",
      sections: [
        ["ተግባሩን ከመሣሪያው ጋር ያዛምዱ", "እንደ ረቂቅ ማዘጋጀት፣ መመደብ ወይም የተፈቀደ መረጃን መፈለግ ባሉ ብዙ ጽሑፍ በሚጠይቁ ሥራዎች ይጀምሩ። መሣሪያው የትኛውን መረጃ ማግኘት እንደሚችልና ግብዓቱ ሙሉ ባይሆን ምን ማድረግ እንዳለበት ይወስኑ። በሰው ላይ ከፍተኛ ተጽዕኖ ሊያሳድሩ ለሚችሉ ሥራዎች የሰው ውሳኔ ያስፈልግ።"],
        ["የግምገማ ስብስብ ይገንቡ", "የተለመዱ ጥያቄዎችን፣ ግልጽ ያልሆኑ ሁኔታዎችንና መሣሪያው መቃወም ያለበትን ተግባር የሚያሳዩ ምሳሌዎችን ይሰብስቡ። ጥሩ መልስ ምን ማካተት እንዳለበት ይግለጹ፤ በለውጦች ሁሉ ተመሳሳይ ምሳሌዎችን ይገምግሙ። መልሶች ዋና ዝርዝሮችን እንደጠበቁና እርግጠኛ ባልሆኑበት ጊዜ ይህን እንደገለጹ ይመዝግቡ።"],
        ["የሥራ ሂደቱን ሊከታተል የሚችል ያድርጉ", "ስልታዊ ስህተቶችን ለማወቅ ከገምጋሚዎች የሚመጣውን ግብረመልስ ይጠቀሙ። ተጠቃሚዎች መልስን ለማሳወቅና ከሰው ጋር ለመገናኘት መንገድ ይኑራቸው። መሣሪያው፣ ምንጭ መረጃው ወይም የቡድኑ ፍላጎት ሲቀየር ሂደቱን እንደገና ይገምግሙ።"],
      ],
    },
  },
  {
    slug: "digital-transformation-planning", topic: "transformation", title: "Why Digital Transformation Matters",
    summary: "Modernize a process with a clear outcome, a responsible owner, and a realistic transition plan.",
    sections: [
      ["Map the work people do today", "Talk to the people who perform the work and follow the handoffs, including exceptions. Note where they wait, enter the same information twice, or lack enough context to make a decision. Agree on which issue is worth solving first."],
      ["Pilot a manageable change", "Select one workflow and establish a baseline, such as processing time or the number of corrections. Involve the people who will use the new process. Keep a fallback for exceptional cases while the pilot is being evaluated."],
      ["Scale what the pilot proves", "Compare results with the baseline and document what made the change work. Assign someone to own training, support, and monitoring. Use the feedback to decide whether to expand the approach or change direction."],
    ],
    am: {
      title: "ዲጂታል ለውጥ ለምን አስፈላጊ ነው",
      summary: "ሂደትን ግልጽ ውጤት፣ ኃላፊ እና ተግባራዊ የሽግግር ዕቅድ ባለው መንገድ ዘመናዊ ያድርጉ።",
      sections: [
        ["ሰዎች ዛሬ የሚሠሩትን ሥራ ይከታተሉ", "ሥራውን ከሚያከናውኑት ሰዎች ጋር ይነጋገሩ፤ ያልተለመዱ ሁኔታዎችን ጨምሮ የሥራ ርክክቦችን ይከታተሉ። የት እንደሚጠብቁ፣ ተመሳሳይ መረጃን ሁለት ጊዜ እንደሚያስገቡ ወይም ውሳኔ ለመውሰድ በቂ አውድ እንደሚያጡ ይመዝግቡ። መጀመሪያ መፍታት ያለበት ችግር ላይ ይስማሙ።"],
        ["ሊቆጣጠር የሚችል ለውጥ ይሞክሩ", "አንድ የሥራ ሂደት ይምረጡና እንደ ማስኬጃ ጊዜ ወይም የማስተካከያ ብዛት ያለ መነሻ መለኪያ ያዘጋጁ። አዲሱን ሂደት የሚጠቀሙ ሰዎችን ያሳትፉ። ሙከራው እየተገመገመ ሳለ ለልዩ ሁኔታዎች የመተኪያ መንገድ ያቆዩ።"],
        ["ሙከራው ያረጋገጠውን ያስፋፉ", "ውጤቶቹን ከመነሻ መለኪያው ጋር ያወዳድሩና ለውጡ እንዲሳካ ያደረጉትን ይመዝግቡ። ለሥልጠና፣ ድጋፍ እና ክትትል ኃላፊ ይመድቡ። አቀራረቡን ማስፋፋት ወይም አቅጣጫ መቀየር እንዳለበት ለመወሰን ግብረመልሱን ይጠቀሙ።"],
      ],
    },
  },
];

export function guideText(guide: Guide, locale: "en" | "am"): GuideText {
  return locale === "am" ? guide.am : guide;
}

export function topicFor(guide: Guide) {
  return topics.find(([key]) => key === guide.topic)!;
}
