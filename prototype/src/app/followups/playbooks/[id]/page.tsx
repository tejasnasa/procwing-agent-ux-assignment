import type { Metadata } from "next";
import { Suspense } from "react";
import playbook from "@/data/seed/playbook.json";
import { PlaybookEditor } from "@/screens/PlaybookEditor";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ id: playbook.id }];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `${id} · Playbooks · ProcWing` };
}

export default async function PlaybookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<p className="pw-meta">Loading playbook…</p>}>
      <PlaybookEditor id={id} />
    </Suspense>
  );
}
