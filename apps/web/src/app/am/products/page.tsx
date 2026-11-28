import type { Metadata } from "next";
import { ProductDirectory } from "../../products/components";

export const metadata: Metadata = {
  title: "ምርቶች | Sholit Technologies PLC",
  description: "የሾሊት ምርቶችን ያስሱ።",
};

export default function AmharicProductsPage() {
  return <ProductDirectory locale="am" />;
}
