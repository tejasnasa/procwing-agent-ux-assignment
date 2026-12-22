import type { Metadata } from "next";
import payments from "@/data/seed/payments.json";
import { PaymentWorkspace } from "@/screens/PaymentWorkspace";

export const dynamicParams = false;

export function generateStaticParams() {
  return payments.payments.map((p) => ({ txnId: p.txnId }));
}

export async function generateMetadata({ params }: { params: Promise<{ txnId: string }> }): Promise<Metadata> {
  const { txnId } = await params;
  return { title: `${txnId} · Payments · ProcWing` };
}

export default async function PaymentPage({ params }: { params: Promise<{ txnId: string }> }) {
  const { txnId } = await params;
  return <PaymentWorkspace txnId={txnId} />;
}
