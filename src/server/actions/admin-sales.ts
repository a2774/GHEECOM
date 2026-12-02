"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  istDay,
  istDayStart,
  maxSaleTerms,
  type Sale,
  saleDatesProblem,
  saleNamePattern,
  saleStatus,
} from "@/lib/sales";
import { logAdminAction, requireAdmin } from "@/server/auth/admin-session";
import { getSales, listSaleProducts, saveSales } from "@/server/services/sales";

export type SaleFormState = { message: string } | null;

const dayMs = 24 * 60 * 60 * 1000;

const formSchema = z.object({
  name: z.string().trim(),
  type: z.enum(["percent", "fixed"]),
  value: z.coerce.number(),
  startDay: z.string(),
  endDay: z.string(),
  terms: z.string().trim().max(maxSaleTerms, `Keep the terms to ${maxSaleTerms} characters.`),
  scope: z.enum(["all", "selected"]),
  productIds: z.string().default(""),
});

/** Prices on the store, in the cart and at checkout change with a sale, so every cached page refreshes. */
function refreshStore() {
  updateTag("products");
  updateTag("storefront");
  updateTag("admin");
  revalidatePath("/admin/marketing/sales");
}

/**
 * Creates a sale from the "Set up a sale" steps. Everything is checked again here: the name (letters
 * and numbers, not used before), the discount, the dates (from today, up to 30 days) and the products.
 */
export async function createSale(_previous: SaleFormState, form: FormData): Promise<SaleFormState> {
  const admin = await requireAdmin("admin");
  const parsed = formSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Check the sale details." };
  const data = parsed.data;

  if (!saleNamePattern.test(data.name)) return { message: "The sale name must be 3 to 30 letters and numbers only." };
  const existing = await getSales();
  if (existing.some((sale) => sale.name.toLowerCase() === data.name.toLowerCase())) {
    return { message: `A sale named ${data.name} already exists. Choose another name.` };
  }

  let value: number;
  if (data.type === "percent") {
    if (!Number.isInteger(data.value) || data.value < 1 || data.value > 90) return { message: "Choose a discount from 1% to 90%." };
    value = data.value;
  } else {
    if (!(data.value >= 1) || data.value > 1_000_000) return { message: "Enter an amount off from ₹1 to ₹10,00,000." };
    value = Math.round(data.value * 100);
  }

  const now = new Date();
  const datesProblem = saleDatesProblem(data.startDay, data.endDay, istDay(now));
  if (datesProblem) return { message: datesProblem };

  let productIds: number[] = [];
  if (data.scope === "selected") {
    const chosen = new Set(data.productIds.split(",").map(Number).filter((id) => Number.isInteger(id) && id > 0));
    const live = await listSaleProducts();
    productIds = live.filter(({ id }) => chosen.has(id)).map(({ id }) => id);
    if (productIds.length === 0) return { message: "Choose at least one product for the sale." };
  }

  const sale: Sale = {
    id: randomUUID(),
    name: data.name.toUpperCase(),
    type: data.type,
    value,
    startsAt: istDayStart(data.startDay).toISOString(),
    // Runs to the end of the last day, midnight in India.
    endsAt: new Date(istDayStart(data.endDay).getTime() + dayMs).toISOString(),
    terms: data.terms,
    scope: data.scope,
    productIds,
    createdAt: now.toISOString(),
    stoppedAt: null,
  };
  await saveSales([sale, ...existing]);
  await logAdminAction(admin, "create", "sale", undefined, sale.name);
  refreshStore();
  redirect(`/admin/marketing/sales?created=${encodeURIComponent(sale.name)}`);
}

/** Ends a live or scheduled sale now; prices go back to normal straight away. */
export async function endSale(id: string) {
  const admin = await requireAdmin("admin");
  const now = new Date();
  const sales = await getSales();
  const sale = sales.find((entry) => entry.id === id);
  if (!sale || saleStatus(sale, now) === "ended") return;
  await saveSales(sales.map((entry) => (entry.id === id ? { ...entry, stoppedAt: now.toISOString() } : entry)));
  await logAdminAction(admin, "end", "sale", undefined, sale.name);
  refreshStore();
}

/** Removes a sale that has not started or has already ended. A live sale is ended first. */
export async function deleteSale(id: string) {
  const admin = await requireAdmin("admin");
  const sales = await getSales();
  const sale = sales.find((entry) => entry.id === id);
  if (!sale || saleStatus(sale, new Date()) === "live") return;
  await saveSales(sales.filter((entry) => entry.id !== id));
  await logAdminAction(admin, "delete", "sale", undefined, sale.name);
  refreshStore();
}
