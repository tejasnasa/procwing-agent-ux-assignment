import type { Metadata } from "next";
import invoices from "@/data/seed/invoices.json";
import { InvoiceDetail } from "@/screens/InvoiceDetail";

export const dynamicParams = false;

export function generateStaticParams() {
  return invoices.invoices.map((i) => ({ invoiceNo: i.invoiceNo }));
}

export async function generateMetadata({ params }: { params: Promise<{ invoiceNo: string }> }): Promise<Metadata> {
  const { invoiceNo } = await params;
  return { title: `${invoiceNo} · Invoices · ProcWing` };
}

export default async function InvoicePage({ params }: { params: Promise<{ invoiceNo: string }> }) {
  const { invoiceNo } = await params;
  return <InvoiceDetail invoiceNo={invoiceNo} />;
}
