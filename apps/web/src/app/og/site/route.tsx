import { renderCard } from "../og-card";

export async function GET() {
  return renderCard({
    name: "Sholit Technologies",
    description: "Software engineering, AI, and digital products built for everyday work.",
    visual: { kind: "mark" },
    footer: "sholit.com",
  });
}
