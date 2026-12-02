import { connection } from "next/server";

import { SaleWizard } from "@/components/admin/sale-wizard";
import { istDay } from "@/lib/sales";
import { requireAdmin } from "@/server/auth/admin-session";
import { getSales, listSaleProducts } from "@/server/services/sales";

export const metadata = { title: "Set up a sale | Marketing | Admin | Ganga Handmade" };

export const instant = false;

export default async function NewSalePage() {
  await requireAdmin("admin");
  await connection();
  const [products, sales] = await Promise.all([listSaleProducts(), getSales()]);

  return (
    <SaleWizard
      today={istDay(new Date())}
      takenNames={sales.map(({ name }) => name.toLowerCase())}
      products={products.map((product) => ({ ...product, pricePaise: Number(product.pricePaise ?? 0) }))}
    />
  );
}
