import Link from "next/link";

export function PageIntro({ title, description, backHref = "/", backLabel = "Home" }: {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <header className="page-intro">
      <nav aria-label="Breadcrumb"><Link href={backHref}>{backLabel}</Link><span aria-hidden="true"> / </span><span aria-current="page">{title}</span></nav>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  );
}
