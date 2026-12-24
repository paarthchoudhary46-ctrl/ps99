"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Trader } from "@/components/Community";
function Profile() {
  const id = useSearchParams().get("id") || "";
  return <Trader key={id} id={id} />;
}
export default function Page() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Suspense fallback={<p>Loading profile…</p>}>
        <Profile />
      </Suspense>
    </div>
  );
}
