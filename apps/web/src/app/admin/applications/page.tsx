import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, parsePage } from "../../content-api";

export const metadata: Metadata = {
  title: "Applications | Sholit Technologies",
  robots: { index: false, follow: false },
};

type ApplicationPage = {
  items: { id: string; details: { name: string; job_title: string; email: string; cover_letter: string } }[];
  has_next_page: boolean;
};

export default async function Applications({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const page = parsePage((await searchParams).page);
  const response = await apiRequest(`/api/v1/admin/applications?page=${page}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = response?.ok ? await response.json() as ApplicationPage : undefined;
  return (
    <main id="main" className="sholit-admin-page">
      <header className="sholit-admin-page-heading">
        <div>
          <p className="sholit-admin-eyebrow">Content &amp; recruitment</p>
          <h1>Applications</h1>
          <p>Review submitted applications and candidate details.</p>
        </div>
      </header>
      <section className="sholit-admin-panel" aria-labelledby="applications-list-title">
        <div className="sholit-admin-panel-heading">
          <h2 id="applications-list-title">Job applications</h2>
          {data && <p>Page {page}</p>}
        </div>
        {!data && (
          <p className="sholit-admin-notice" data-state="error" role="alert">
            {response?.status === 403 ? "Your role does not allow application access." : "Applications are temporarily unavailable."}
          </p>
        )}
        {data?.items.length === 0 && (
          <div className="sholit-admin-empty">
            <h3>No applications on this page</h3>
            <p>New applications will appear here when candidates apply.</p>
          </div>
        )}
        {data?.items.map((item) => (
          <details className="sholit-admin-entry" key={item.id}>
            <summary>{item.details.job_title} · {item.details.name}</summary>
            <div className="sholit-admin-entry-content">
              <p>{item.details.email}</p>
              <p className="sholit-admin-preserved-text">{item.details.cover_letter}</p>
              <a className="sholit-admin-inline-link" href={`/admin/applications/${item.id}/cv`}>Download resume</a>
            </div>
          </details>
        ))}
        <nav className="sholit-admin-pagination" aria-label="Application pages">
          {page > 1 && <Link className="sholit-admin-button" href={`?page=${page - 1}`}>Previous page</Link>}
          {data?.has_next_page && page < 10000 && <Link className="sholit-admin-button" href={`?page=${page + 1}`}>Next page</Link>}
        </nav>
      </section>
    </main>
  );
}
