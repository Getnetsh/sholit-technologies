import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { apiRequest } from "../../content-api";
import { deleteProduct, saveProduct, setProductArchiveState } from "./actions";
import type { Product } from "../../products/product-display";
import "./products-admin.css";

type ProductRecord = Product & { published: boolean; archived: boolean; sort_order: number };

type ProductResponse = { items: ProductRecord[] };

const availabilityLabels: Record<string, string> = {
  active: "Active", beta: "Beta", coming_soon: "Coming Soon", maintenance: "Maintenance", unavailable: "Unavailable",
};

function ImageField({ label, name, url, alt, hint }: { label: string; name: "logo" | "image"; url: string | null; alt: string | null; hint: string }) {
  return <fieldset className="sholit-admin-image-field"><legend>{label}</legend>
    <div className="sholit-admin-image-preview">{url ? <img src={url} alt="" /> : <span>No image</span>}</div>
    <div>
      <label>Upload a new image<input name={`${name}_file`} type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
      <label>Or image address<input name={`${name}_url`} defaultValue={url ?? ""} maxLength={500} placeholder="/products/name.png or https://…" /></label>
      <label>Description for screen readers<input name={`${name}_alt`} defaultValue={alt ?? ""} maxLength={200} /></label>
      <small>{hint} PNG, JPEG, WebP or GIF, up to 5 MB. Clear the address to remove the image.</small>
    </div>
  </fieldset>;
}

function ProductForm({ product }: { product?: ProductRecord }) {
  return <form className="sholit-admin-editor-form" action={saveProduct}>
    <fieldset><legend>Basics</legend>
      <label>Registry key<input name="slug" defaultValue={product?.slug} readOnly={!!product} maxLength={80} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <label>Product name<input name="name" defaultValue={product?.name} maxLength={160} required /></label>
      <label>Sholit domain<input name="sholit_domain" defaultValue={product?.sholit_domain ?? `${product?.slug ?? "product"}.sholit.com`} maxLength={253} required /></label>
      <label>Product website address<input name="destination_url" type="url" defaultValue={product?.destination_url ?? ""} maxLength={500} placeholder="https://…" /></label>
      <label>Position in lists (lower shows first)<input name="sort_order" type="number" defaultValue={product?.sort_order ?? 0} min={0} max={100000} step={1} required /></label>
    </fieldset>
    <fieldset><legend>Card text · English</legend>
      <label>Category<input name="category" defaultValue={product?.category ?? ""} maxLength={80} /></label>
      <label>Tagline<input name="tagline" defaultValue={product?.tagline ?? ""} maxLength={200} /></label>
      <label>Description<textarea name="description" defaultValue={product?.description ?? ""} maxLength={4000} rows={4} /></label>
      <label>Button label<input name="cta_label" defaultValue={product?.cta_label ?? ""} maxLength={80} placeholder={`Open ${product?.name ?? "product"}`} /></label>
      <label>Audience<input name="audience" defaultValue={product?.audience ?? ""} maxLength={500} /></label>
      <label>Benefits, one per line<textarea name="benefits" defaultValue={product?.benefits.join("\n") ?? ""} maxLength={3000} rows={4} /></label>
    </fieldset>
    <fieldset lang="am"><legend>Card text · Amharic</legend>
      <label>ምድብ (Category)<input name="category_am" defaultValue={product?.category_am ?? ""} maxLength={80} /></label>
      <label>መለያ ቃል (Tagline)<input name="tagline_am" defaultValue={product?.tagline_am ?? ""} maxLength={200} /></label>
      <label>መግለጫ (Description)<textarea name="description_am" defaultValue={product?.description_am ?? ""} maxLength={4000} rows={4} /></label>
      <label>የአዝራር ጽሑፍ (Button label)<input name="cta_label_am" defaultValue={product?.cta_label_am ?? ""} maxLength={80} /></label>
      <label>ጥቅሞች, one per line (Benefits)<textarea name="benefits_am" defaultValue={product?.benefits_am?.join("\n") ?? ""} maxLength={3000} rows={4} /></label>
    </fieldset>
    <fieldset><legend>Card look</legend>
      <ImageField label="Icon" name="logo" url={product?.logo_url ?? null} alt={product?.logo_alt ?? null} hint="Shown in the small square on the card." />
      <ImageField label="Card picture" name="image" url={product?.image_url ?? null} alt={product?.image_alt ?? null} hint="Fills the top of the card and is shown on the product page." />
      <div className="sholit-admin-colour-field">
        <label>Card background colour<input name="card_background" type="color" defaultValue={product?.card_background ?? "#0c2445"} /></label>
        <label className="consent"><input name="card_background_default" type="checkbox" defaultChecked={!product?.card_background} />Use the standard Sholit background</label>
        <small>The colour shows behind the icon, and wherever the card picture does not cover.</small>
      </div>
    </fieldset>
    <fieldset><legend>Visibility</legend>
      <label>Availability<select name="availability" defaultValue={product?.availability ?? ""}>
        <option value="">Not confirmed</option>
        {Object.entries(availabilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className="consent"><input name="published" type="checkbox" defaultChecked={product?.published ?? true} />Show in the public product directory</label>
      <label className="consent"><input name="landing_page_available" type="checkbox" defaultChecked={product?.landing_page_available ?? false} />The product website is live (otherwise visitors see a coming-soon page)</label>
      <label className="consent"><input name="external_enabled" type="checkbox" defaultChecked={product?.external_enabled ?? true} />Show the button that opens the product website</label>
      <label className="consent"><input name="verified" type="checkbox" defaultChecked={product?.verified} />Details confirmed by the product owner (super administrators only)</label>
    </fieldset>
    <button className="button" type="submit">Save product</button>
  </form>;
}

export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string; archived?: string; restored?: string; error?: string; reason?: string }> }) {
  const token = (await cookies()).get("sholit_admin_session")?.value;
  if (!token) redirect("/admin");
  const query = await searchParams;
  const response = await apiRequest("/api/v1/admin/products", { headers: { Authorization: `Bearer ${token}` } });
  const products = response?.ok ? (await response.json() as ProductResponse).items : undefined;
  if (response?.status === 404) notFound();

  const counts = products
    ? {
        total: products.length,
        published: products.filter((product) => product.published && !product.archived).length,
        verified: products.filter((product) => product.verified).length,
        live: products.filter((product) => product.landing_page_available).length,
      }
    : null;

  return (
    <main id="main" className="sholit-admin-page products-admin">
      <header className="sholit-admin-page-heading product-admin-heading">
        <div>
          <p className="sholit-admin-eyebrow">Administration / Products</p>
          <h1>Product registry</h1>
          <p>
            Manage product information, publishing, and public destinations.
            Confirm a destination works before marking its landing page live.
          </p>
        </div>
        <details className="product-admin-create">
          <summary className="sholit-admin-button is-primary">Add product</summary>
          <div className="sholit-admin-popover product-admin-create-panel">
            <h2>Create a product</h2>
            <ProductForm />
          </div>
        </details>
      </header>

      {query.saved && <p className="sholit-admin-notice" data-state="success" role="status">Saved {query.saved}.</p>}
      {query.deleted && <p className="sholit-admin-notice" data-state="success" role="status">Deleted {query.deleted}.</p>}
      {query.archived && <p className="sholit-admin-notice" data-state="success" role="status">Archived {query.archived}; it is hidden from the public directory.</p>}
      {query.restored && <p className="sholit-admin-notice" data-state="success" role="status">Restored {query.restored}.</p>}
      {query.error && <p className="sholit-admin-notice" data-state="error" role="alert">{query.error === "permissions" ? "Only a super administrator can change the “details confirmed” setting." : query.error === "save" ? `The product was not saved. ${query.reason ?? "Check its fields and try again."}` : "That action did not complete. Try again."}</p>}

      {!products && (
        <section className="sholit-admin-panel" role="alert">
          <h2>Product registry unavailable</h2>
          <p>{response?.status === 403 ? "Your role cannot manage products." : "The product registry could not be loaded. Try again later."}</p>
        </section>
      )}

      {products && counts && (
        <>
          <section className="sholit-admin-stat-grid product-admin-stats" aria-label="Product registry summary">
            {[
              ["Products", counts.total],
              ["Published", counts.published],
              ["Verified", counts.verified],
              ["Live destinations", counts.live],
            ].map(([label, amount]) => (
              <article className="sholit-admin-stat" key={label}>
                <span>{label}</span>
                <strong>{amount}</strong>
              </article>
            ))}
          </section>

          <section className="sholit-admin-panel product-admin-list" aria-labelledby="product-admin-list-title">
            <header className="sholit-admin-panel-heading product-admin-list-heading">
              <div>
                <h2 id="product-admin-list-title">Products</h2>
                <p>{products.length} registry {products.length === 1 ? "entry" : "entries"}</p>
              </div>
            </header>

            {products.length === 0 ? (
              <div className="sholit-admin-empty">
                <h3>No products yet</h3>
                <p>Add a product to start building the public directory.</p>
              </div>
            ) : (
              <div className="product-admin-grid">
                {products.map((product) => (
                  <article className="sholit-admin-panel product-admin-card" key={product.slug}>
                    <header className="product-admin-card-heading">
                      <div className="product-admin-identity">
                        <div className="product-admin-logo">
                          {product.logo_url ? <img src={product.logo_url} alt="" /> : <span aria-hidden="true">{product.name.slice(0, 1)}</span>}
                        </div>
                        <div>
                          <p className="product-admin-category">{product.category || "Product"}</p>
                          <h3>{product.name}</h3>
                        </div>
                      </div>
                      <div className="product-admin-badges">
                        <span data-state={product.verified ? "verified" : "unverified"}>
                          {product.verified ? "Verified" : "Needs verification"}
                        </span>
                        <span data-state={product.archived ? "archived" : product.published ? "published" : "hidden"}>
                          {product.archived ? "Archived" : product.published ? "Published" : "Hidden"}
                        </span>
                      </div>
                    </header>

                    <p className="product-admin-tagline">
                      {product.tagline || product.description || "No product description has been added."}
                    </p>

                    <dl className="product-admin-facts">
                      <div>
                        <dt>Availability</dt>
                        <dd>{availabilityLabels[product.availability ?? ""] ?? "Not confirmed"}</dd>
                      </div>
                      <div>
                        <dt>Destination</dt>
                        <dd>{product.landing_page_available ? "Live" : "Coming soon"}</dd>
                      </div>
                      <div>
                        <dt>Domain</dt>
                        <dd>{product.sholit_domain}</dd>
                      </div>
                    </dl>

                    <div className="product-admin-card-actions">
                      <details className="product-admin-edit">
                        <summary className="sholit-admin-button">Edit product</summary>
                        <div className="sholit-admin-popover product-admin-edit-panel">
                          <ProductForm product={product} />
                        </div>
                      </details>
                      <form action={setProductArchiveState}>
                        <input type="hidden" name="slug" value={product.slug} />
                        <input type="hidden" name="archive_action" value={product.archived ? "restore" : "archive"} />
                        <button className="sholit-admin-button" type="submit">
                          {product.archived ? "Restore" : "Archive"}
                        </button>
                      </form>
                    </div>

                    <details className="product-admin-delete">
                      <summary>Delete product permanently</summary>
                      <p>This permanently removes the registry entry. The product application and its data are not affected.</p>
                      <form action={deleteProduct}>
                        <input type="hidden" name="slug" value={product.slug} />
                        <button className="sholit-admin-button is-danger" type="submit">Confirm permanent deletion</button>
                      </form>
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
