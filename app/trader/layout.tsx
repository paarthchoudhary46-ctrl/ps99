import type { ReactNode } from "react";

export const metadata = {
  title: "Trader profile",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
