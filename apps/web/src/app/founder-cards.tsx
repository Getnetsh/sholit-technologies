import Image from "next/image";

const founders = [
  { name: "Zinaw Shiferaw", role: "Founder · Senior Software Engineer", image: "/images/founder-zinaw.png" },
  { name: "Getnet Shiferaw", role: "Co-Founder · Software Engineer", image: "/images/founder-getnet.jpeg" },
] as const;

type FounderCardsProps = {
  headingLevel?: 2 | 3;
};

export function FounderCards({ headingLevel = 2 }: FounderCardsProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <div className="founder-grid">
      {founders.map(({ name, role, image }) => (
        <article className="public-panel founder-card" key={name}>
          <div className="founder-avatar">
            <Image src={image} alt={`Portrait of ${name}`} fill sizes="96px" />
          </div>
          <div className="founder-card-copy">
            <Heading>{name}</Heading>
            <p className="founder-role">{role}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

export { founders };
