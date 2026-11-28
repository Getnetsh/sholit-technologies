import type { Metadata } from "next";
import { ProductDirectory } from "./components";

export const metadata: Metadata = {
  title: "Products | Sholit Technologies PLC",
  description: "Explore products across the Sholit ecosystem.",
};

export default function ProductsPage() {
  return <ProductDirectory />;
}
