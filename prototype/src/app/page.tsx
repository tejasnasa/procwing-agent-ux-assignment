"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Static export has no server redirects, so "/" sends the browser to /today on mount. */
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/today");
  }, [router]);
  return <p className="pw-meta">Opening Today…</p>;
}
