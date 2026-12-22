import type { Metadata } from "next";
import { Gallery } from "@/screens/Gallery";

export const metadata: Metadata = {
  title: "Component gallery · ProcWing",
};

export default function ComponentGalleryPage() {
  return <Gallery />;
}
