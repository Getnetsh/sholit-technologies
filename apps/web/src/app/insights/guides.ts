export const topics = [
  ["ai", "Artificial Intelligence", "chip"],
  ["software", "Software Engineering", "code"],
  ["cloud", "Cloud & DevOps", "cloud"],
  ["security", "Cybersecurity", "shield"],
  ["data", "Data & Analytics", "growth"],
  ["transformation", "Digital Transformation", "layers"],
] as const;

type Topic = typeof topics[number][0];
export type Guide = { slug: string; topic: Topic; title: string; summary: string; sections: [string, string][] };

export const guides: Guide[] = [
  {
    slug: "generative-ai-workflows", topic: "ai", title: "How Generative AI Can Improve Business Workflows",
    summary: "Choose a narrowly defined task, measure the result, and keep people in control of consequential decisions.",
    sections: [
      ["Start with a repeatable task", "Look for work with a clear input, a predictable output, and an existing reviewer. Drafting summaries from approved internal documents is a better first trial than asking an assistant to run a whole customer process. List the cases that should remain manual before the pilot begins."],
      ["Measure the whole workflow", "Create a small set of representative examples and ask reviewers to record errors, rework, and time spent. Compare the assisted and existing workflows using the same examples. Track whether the drafts actually save review time and whether mistakes are easy to catch."],
      ["Decide what can go live", "Define what data the tool may read and who can approve the output. Preserve the previous workflow during the pilot. Expand only after the team agrees on the failure thresholds and knows how to pause or roll back the assistant."],
    ],
  },
  {
    slug: "scalable-nextjs-applications", topic: "software", title: "Building Scalable Web Applications with Next.js",
    summary: "Set clear boundaries between routes, shared components, and business logic so a growing application stays maintainable.",
    sections: [
      ["Organize around user tasks", "Start with the routes users actually need. Keep the page responsible for assembling the view and put reusable business logic in code that can be tested without rendering the page. Let recurring patterns guide when you extract shared components."],
      ["Treat slow and empty states as part of the design", "Define what a page shows when data is loading, unavailable, or empty. Review the experience on smaller screens and slower connections. A useful fallback should tell users whether they can retry and how to continue."],
      ["Measure before adding complexity", "Choose one important user journey and measure its response time and error rate. Check database calls, large assets, and unnecessary client work before introducing additional caching or infrastructure. Recheck the same journey after each change."],
    ],
  },
  {
    slug: "practical-cicd", topic: "cloud", title: "A Practical Guide to CI/CD for Modern Teams",
    summary: "Build a pipeline that gives developers fast feedback and keeps releases recoverable.",
    sections: [
      ["Make checks predictable", "Run formatting checks, tests, and the production build from the same committed source. Keep the commands easy to run locally. Record what passed for each change so reviewers can identify failures without reproducing the entire pipeline."],
      ["Promote a tested build", "Give each build a traceable identifier. Use a staging environment to check settings and important user workflows before release. Keep production credentials out of build logs and limit which steps can use them."],
      ["Plan recovery before release", "Write down how to restore the previous build and who can authorize that action. Treat data migrations separately when their effects cannot be rolled back with the application code. Verify the recovery procedure in a test environment."],
    ],
  },
  {
    slug: "application-security-basics", topic: "security", title: "Essential Security Practices for Modern Applications",
    summary: "Review what the application protects, limit access, and make security checks part of normal releases.",
    sections: [
      ["Map sensitive data and permissions", "List the data your application collects and who needs to act on it. Give people and services only the access necessary for their work. Review permissions when responsibilities change."],
      ["Validate at the boundary", "Validate data on the server and handle invalid input consistently. Keep credentials outside source control and record operational errors without copying personal data into logs. Make dependency review and security updates part of the normal release process."],
      ["Practice responding to issues", "Define where users and staff can report a problem and who triages it. Check that the team can restore a backup and rotate credentials when necessary. Document what happened and which follow-up actions reduce recurrence."],
    ],
  },
  {
    slug: "actionable-business-analytics", topic: "data", title: "Turning Data into Actionable Business Insights",
    summary: "Build reporting around the decisions people make and make the underlying definitions visible.",
    sections: [
      ["Choose a decision first", "Ask what action a person should take when a number changes. Agree on who owns the decision and how frequently the information needs to be refreshed. Build the smallest report that answers that question."],
      ["Make measures reproducible", "Write down the source, time period, and calculation for each measure. State how missing records and corrections are handled. Reconcile a few results with the source data before sharing the report."],
      ["Review whether the report helps", "Ask users which decisions changed after they started reviewing the dashboard. Correct unclear measures and remove charts no one uses. Keep an owner responsible for the reporting definitions as the business changes."],
    ],
  },
  {
    slug: "llm-applications-in-business", topic: "ai", title: "LLM Applications in Real-World Business",
    summary: "Evaluate language-model tools on real examples and define when they should defer to a person.",
    sections: [
      ["Match the task to the tool", "Start with text-heavy work such as drafting, classification, or searching approved material. Decide which information the tool may access and what it should do when input is incomplete. Require a human decision for work that can materially affect a person."],
      ["Build an evaluation set", "Collect examples of ordinary requests, ambiguous cases, and tasks the tool should decline. Define what a good answer includes, then review the same examples across changes. Record whether answers preserve key details and acknowledge uncertainty."],
      ["Keep the workflow observable", "Use feedback from reviewers to spot systematic errors. Give users a way to flag an answer and reach a person. Reassess the process when the tool, the source data, or the team’s needs change."],
    ],
  },
  {
    slug: "digital-transformation-planning", topic: "transformation", title: "Why Digital Transformation Matters",
    summary: "Modernize a process with a clear outcome, a responsible owner, and a realistic transition plan.",
    sections: [
      ["Map the work people do today", "Talk to the people who perform the work and follow the handoffs, including exceptions. Note where they wait, enter the same information twice, or lack enough context to make a decision. Agree on which issue is worth solving first."],
      ["Pilot a manageable change", "Select one workflow and establish a baseline, such as processing time or the number of corrections. Involve the people who will use the new process. Keep a fallback for exceptional cases while the pilot is being evaluated."],
      ["Scale what the pilot proves", "Compare results with the baseline and document what made the change work. Assign someone to own training, support, and monitoring. Use the feedback to decide whether to expand the approach or change direction."],
    ],
  },
];

export function topicFor(guide: Guide) {
  return topics.find(([key]) => key === guide.topic)!;
}
