import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { deleteProduct, saveProduct, setProductArchiveState } from "./actions";

type ProductRecord = {
  slug: string;
  name: string;
  sholit_domain: string;
  destination_url: string | null;
  category: string | null;
  tagline: string | null;
  description: string | null;
  audience: string | null;
  benefits: string[];
  logo_url: string | null;
  logo_alt: string | null;
  image_url: string | null;
  image_alt: string | null;
  availability: string | null;
  external_enabled: boolean;
  landing_page_available: boolean;
  verified: boolean;
  published: boolean;
  archived: boolean;
  sort_order: number;
};

type ProductResponse = { items: ProductRecord[] };

const availabilityLabels: Record<string, string> = {
  active: "Active", beta: "Beta", coming_soon: "Coming Soon", maintenance: "Maintenance", unavailable: "Unavailable",
};

function ProductForm({ product }: { product?: ProductRecord }) {
  return <form className="inquiry-form" action={saveProduct}>
    <label>Registry key<input name="slug" defaultValue={product?.slug} readOnly={!!product} maxLength={80} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
    <label>Product name<input name="name" defaultValue={product?.name} maxLength={160} required /></label>
    <label>Sholit domain<input name="sholit_domain" defaultValue={product?.sholit_domain ?? `${product?.slug ?? "product"}.sholit.com`} maxLength={253} required /></label>
    <label>Approved destination URL<input name="destination_url" type="url" defaultValue={product?.destination_url ?? ""} maxLength={500} /></label>
    <label>Category<input name="category" defaultValue={product?.category ?? ""} maxLength={80} /></label>
    <label>Tagline<input name="tagline" defaultValue={product?.tagline ?? ""} maxLength={200} /></label>
    <label>Description<textarea name="description" defaultValue={product?.description ?? ""} maxLength={4000} rows={4} /></label>
    <label>Audience<input name="audience" defaultValue={product?.audience ?? ""} maxLength={500} /></label>
    <label>Benefits, one per line<textarea name="benefits" defaultValue={product?.benefits.join("\n") ?? ""} maxLength={3000} rows={4} /></label>
    <label>Logo URL<input name="logo_url" type="url" defaultValue={product?.logo_url ?? ""} maxLength={500} /></label>
    <label>Logo alternative text<input name="logo_alt" defaultValue={product?.logo_alt ?? ""} maxLength={200} /></label>
    <label>Image URL<input name="image_url" type="url" defaultValue={product?.image_url ?? ""} maxLength={500} /></label>
    <label>Image alternative text<input name="image_alt" defaultValue={product?.image_alt ?? ""} maxLength={200} /></label>
    <label>Availability<select name="availability" defaultValue={product?.availability ?? ""}>
      <option value="">Not confirmed</option>
      {Object.entries(availabilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    <label className="consent"><input name="landing_page_available" type="checkbox" defaultChecked={product?.landing_page_available ?? false} />A public landing page is live for this product</label>
    {product?.slug === "yeneguday" ? <><input type="hidden" name="external_enabled" value="off" /><p role="note">External linking is disabled for this product in the public directory.</p></> : <label className="consent"><input name="external_enabled" type="checkbox" defaultChecked={product?.external_enabled ?? true} />Allow visitors to open this external product page in a new tab</label>}
    <label>Sort order<input name="sort_order" type="number" defaultValue={product?.sort_order ?? 0} min={0} max={100000} step={1} required /></label>
    <label className="consent"><input name="verified" type="checkbox" defaultChecked={product?.verified} />Product details and destination verified by an owner</label>
    <label className="consent"><input name="published" type="checkbox" defaultChecked={product?.published ?? true} />Show in the public product directory</label>
    <button className="button" type="submit">Save product</button>
  </form>;
}

export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string; archived?: string; restored?: string; error?: string }> }) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const response = await apiRequest("/api/v1/admin/products", { headers: { Authorization: `Bearer ${token}` } });
  const products = response?.ok ? (await response.json() as ProductResponse).items : undefined;
  if (response?.status === 404) notFound();

  return <main id="main" className="shell section subpage">
    <Link href="/admin">Back to administration</Link>
    <h1>Product registry</h1>
    <p>Set “landing page is live” only after its public destination works. Otherwise, visitors see the Sholit coming-soon page and can request an update.</p>
    {query.saved && <p role="status">Saved {query.saved}.</p>}
    {query.deleted && <p role="status">Deleted {query.deleted}.</p>}
    {query.archived && <p role="status">Archived {query.archived}; it is hidden from the public directory.</p>}
    {query.restored && <p role="status">Restored {query.restored}.</p>}
    {query.error && <p role="alert">{query.error === "permissions" ? "Only a super administrator can verify product details." : "The product could not be saved. Check its fields and approved destination URL."}</p>}
    {!products && <p role="alert">Product registry is unavailable. {response?.status === 403 ? "Your role cannot manage products." : "Try again later."}</p>}
    {products && <div className="page-details">
      <details className="service"><summary>Add a product</summary><ProductForm /></details>
      {products.map((product) => <details className="service" key={product.slug}>
        <summary>{product.name} · {product.archived ? "Archived" : product.verified ? "Verified" : "Needs verification"} · {product.landing_page_available ? "Landing page live" : "Coming soon"} · {product.published ? "Published" : "Hidden"}</summary>
        <ProductForm product={product} />
        <form action={setProductArchiveState}>
          <input type="hidden" name="slug" value={product.slug} />
          <input type="hidden" name="archive_action" value={product.archived ? "restore" : "archive"} />
          <button className="button button-secondary" type="submit">{product.archived ? "Restore to registry" : "Archive and hide from directory"}</button>
        </form>
        <details className="page-details"><summary>Delete product permanently</summary>
          <p>This permanently removes the registry entry. The product application and its data are not affected.</p>
          <form action={deleteProduct}><input type="hidden" name="slug" value={product.slug} /><button className="button button-secondary" type="submit">Confirm permanent deletion</button></form>
        </details>
      </details>)}
    </div>}
  </main>;
}
