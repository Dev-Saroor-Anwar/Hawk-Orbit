import { Archivo, Inter, Noto_Sans_Devanagari } from "next/font/google";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["700", "800", "900"] });
// Hindi text falls back to this font; Latin letters keep using Inter and Archivo.
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], preload: false });

/** The font variables for the <html> element of every root layout. */
export const fontVariables = `${inter.variable} ${archivo.variable} ${devanagari.variable}`;
