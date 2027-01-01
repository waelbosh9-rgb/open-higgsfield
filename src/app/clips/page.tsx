import type { Metadata } from "next";
import { Bebas_Neue, Inter, Montserrat, Noto_Sans, Noto_Serif } from "next/font/google";

import { ClipsApp } from "@/clips/ui/clips-app";

import "@/openhiggsfield/openhiggsfield.css";
import "@/clips/ui/clips.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-ohf-inter", display: "swap" });

/* The caption fonts, so the editor shows what the video will show. */
const noto = Noto_Sans({ subsets: ["latin"], weight: "700", variable: "--font-clp-noto", display: "swap", preload: false });
const montserrat = Montserrat({ subsets: ["latin"], weight: "700", variable: "--font-clp-montserrat", display: "swap", preload: false });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-clp-bebas", display: "swap", preload: false });
const serif = Noto_Serif({ subsets: ["latin"], weight: "700", variable: "--font-clp-serif", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "Clips",
  description: "Turn a long video into short clips with captions and descriptions.",
  alternates: { canonical: "/clips" },
  robots: { index: false, follow: false },
};

export default function ClipsPage() {
  return <ClipsApp fontClassName={[inter, noto, montserrat, bebas, serif].map((f) => f.variable).join(" ")} />;
}
