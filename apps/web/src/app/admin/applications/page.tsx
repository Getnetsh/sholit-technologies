import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiRequest, parsePage } from "../../content-api";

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
    <main id="main" className="shell section subpage">
      <Link href="/admin">Back to administration</Link>
      <h1>Job applications</h1>
      <div className="page-details">
        {!data && <p>{response?.status === 403 ? "Your role does not allow application access." : "Applications are temporarily unavailable."}</p>}
        {data?.items.length === 0 && <p>No applications on this page.</p>}
        {data?.items.map((item) => (
          <details className="service" key={item.id}>
            <summary>{item.details.job_title} · {item.details.name}</summary>
            <p>{item.details.email}</p>
            <p className="published-body">{item.details.cover_letter}</p>
            <a href={`/admin/applications/${item.id}/cv`}>Download resume</a>
          </details>
        ))}
        <nav className="form-actions" aria-label="Application pages">
          {page > 1 && <Link href={`?page=${page - 1}`}>Previous page</Link>}
          {data?.has_next_page && page < 10000 && <Link href={`?page=${page + 1}`}>Next page</Link>}
        </nav>
      </div>
    </main>
  );
}
