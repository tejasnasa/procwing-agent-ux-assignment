import type { Metadata } from "next";
import customers from "@/data/seed/customers.json";
import { Customer } from "@/screens/Customer";

export const dynamicParams = false;

export function generateStaticParams() {
  return customers.customers.map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const customer = customers.customers.find((c) => c.id === slug);
  return { title: `${customer?.name ?? slug} · Customers · ProcWing` };
}

export default async function CustomerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Customer slug={slug} />;
}
