import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

type Visual = { kind: "logo"; file?: string } | { kind: "mark" } | { kind: "photo"; file: string; crop?: { left: number; top: number; width: number; height: number } };

type CardContent = {
  name: string;
  description: string;
  logo?: string;
  visual: Visual;
  footer: string;
};

// Products whose existing share artwork is already a crisp 1200×630 designed card.
export const DESIGNED_SHARE_CARDS: Record<string, string> = {
  yeneta: "/products/yeneta-share.png",
  zflow: "/products/zflow-share.png",
  zmove: "/products/zmove-share.png",
};

export const PRODUCT_CARDS: Record<string, Omit<CardContent, "footer">> = {
  dagu: { name: "Dagu", description: "Private messaging, voice and video calls, and online meetings.", logo: "dagu.png", visual: { kind: "logo", file: "dagu.png" } },
  yeneguday: { name: "Yeneguday", description: "A Sholit product, coming soon to the Sholit ecosystem.", visual: { kind: "logo" } },
  melaex: { name: "Melaex", description: "Send parcels, carry cargo, and share rides with verified people.", logo: "melaex.png", visual: { kind: "logo", file: "melaex.png" } },
  afalig: { name: "Afalig", description: "Browse local homes, vehicles, jobs, and marketplace listings.", logo: "afalig.png", visual: { kind: "photo", file: "afalig-share.jpeg" } },
  sholgo: { name: "SholGo", description: "Discover bus departures and manage your journeys.", logo: "sholgo.svg", visual: { kind: "photo", file: "sholgo-share.png", crop: { left: -330, top: 70, width: 830, height: 385 } } },
};

export function productShareImage(slug: string): string | undefined {
  if (slug === "yeneguday") return undefined;
  return DESIGNED_SHARE_CARDS[slug] ?? (PRODUCT_CARDS[slug] ? `/og/products/${slug}` : undefined);
}

const MIME: Record<string, string> = { ".png": "image/png", ".jpeg": "image/jpeg", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };

async function dataUri(file: string) {
  const bytes = await readFile(path.join(process.cwd(), "public", "products", file));
  return `data:${MIME[path.extname(file)]};base64,${bytes.toString("base64")}`;
}

function Monogram({ name, size }: { name: string; size: number }) {
  return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, color: "#0c2c55", fontSize: size * .55, letterSpacing: "-0.04em" }}>{name.slice(0, 1)}</div>;
}

export async function renderCard(content: CardContent) {
  const logo = content.logo ? await dataUri(content.logo) : undefined;
  const visual = "file" in content.visual && content.visual.file ? await dataUri(content.visual.file) : undefined;

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", overflow: "hidden", backgroundColor: "#071a36", backgroundImage: "radial-gradient(circle at 88% 8%, rgba(76,170,255,.38), rgba(76,170,255,0) 46%), radial-gradient(circle at 4% 100%, rgba(255,173,69,.16), rgba(255,173,69,0) 38%), linear-gradient(135deg, #051329 0%, #0a2649 52%, #10406f 100%)", color: "#fff", fontFamily: "Geist" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 10, background: "linear-gradient(180deg, #ffad45, #ff7a3d)" }} />

      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640, padding: "64px 0 60px 78px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: 18, background: "#fff", boxShadow: "0 10px 30px rgba(0,0,0,.25)" }}>
            {logo ? <img src={logo} width={46} height={46} style={{ objectFit: "contain" }} /> : content.visual.kind === "mark" ? <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: 18, background: "#061b40", color: "#74daff", fontSize: 40 }}>S</div> : <Monogram name={content.name} size={46} />}
          </div>
          <div style={{ display: "flex", fontSize: 22, letterSpacing: "0.18em", color: "#ffbd69" }}>SHOLIT TECHNOLOGIES</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", fontSize: content.name.length > 14 ? 76 : 96, lineHeight: 1, letterSpacing: "-0.045em" }}>{content.name}</div>
          <div style={{ display: "flex", fontSize: 34, lineHeight: 1.32, color: "#cfe1f7", maxWidth: 540 }}>{content.description}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 24, color: "#9fc4ee" }}>
          <div style={{ width: 10, height: 10, borderRadius: 10, background: "#4fd1a5" }} />
          {content.footer}
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", padding: "56px 64px 56px 8px" }}>
        {content.visual.kind === "photo" && visual
          ? <div style={{ display: "flex", width: 470, height: 500, borderRadius: 32, overflow: "hidden", border: "2px solid rgba(255,255,255,.16)", background: "linear-gradient(160deg, #e9f3ff, #bcd8f5)", boxShadow: "0 30px 70px rgba(0,0,0,.4)" }}>
              {content.visual.crop
                ? <div style={{ display: "flex", position: "relative", width: 470, height: 500 }}><img src={visual} width={content.visual.crop.width} height={content.visual.crop.height} style={{ position: "absolute", left: content.visual.crop.left, top: content.visual.crop.top }} /></div>
                : <img src={visual} width={470} height={500} style={{ objectFit: "cover", objectPosition: "center" }} />}
            </div>
          : content.visual.kind === "mark"
            ? <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 380, height: 380, borderRadius: 88, background: "linear-gradient(145deg, #0b2a5c, #061b40)", border: "2px solid rgba(116,218,255,.35)", boxShadow: "0 30px 80px rgba(0,0,0,.5), 0 0 90px rgba(116,218,255,.18)", color: "#74daff", fontSize: 250, letterSpacing: "-0.06em" }}>S</div>
          : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 380, height: 380, borderRadius: 88, background: "#fff", border: "10px solid rgba(255,255,255,.18)", boxShadow: "0 30px 80px rgba(0,0,0,.45), 0 0 0 26px rgba(120,190,255,.08)" }}>
              {visual ? <img src={visual} width={290} height={290} style={{ objectFit: "contain" }} /> : <Monogram name={content.name} size={290} />}
            </div>}
      </div>
    </div>,
    { ...OG_SIZE, headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" } },
  );
}
