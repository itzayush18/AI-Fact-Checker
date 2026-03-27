import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TruthLens – DFS-Powered Real-Time Fact Checker",
  description:
    "Paste any article, speech, or social media post — TruthLens uses Depth-First Search graph traversal to map, explore, and rate factual claims in real time.",
  keywords: ["fact checker", "DFS", "depth first search", "graph algorithm", "misinformation", "truth", "claims"],
  openGraph: {
    title: "TruthLens – DFS-Powered Real-Time Fact Checker",
    description: "Graph-based fact-checking powered by Depth-First Search algorithm.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
