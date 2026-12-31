import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { ClipsApp } from "@/clips/ui/clips-app";

import "@/openhiggsfield/openhiggsfield.css";
import "@/clips/ui/clips.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-ohf-inter", display: "swap" });

export const metadata: Metadata = {
  title: "Clips",
  description: "Turn a long video into short clips with captions and descriptions.",
  alternates: { canonical: "/clips" },
  robots: { index: false, follow: false },
};

export default function ClipsPage() {
  return <ClipsApp fontClassName={inter.variable} />;
}
