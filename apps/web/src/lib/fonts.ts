import { Archivo, Inter, Noto_Sans_Devanagari, Noto_Sans_Malayalam, Noto_Sans_Tamil } from "next/font/google";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["700", "800", "900"] });
// Indian scripts fall back to these fonts, and a browser downloads one only when a page uses
// its letters. Latin letters keep using Inter and Archivo.
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], preload: false });
const tamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"], preload: false });
const malayalam = Noto_Sans_Malayalam({ variable: "--font-malayalam", subsets: ["malayalam"], preload: false });

/** The font variables for the <html> element of every root layout. */
export const fontVariables = [inter, archivo, devanagari, tamil, malayalam].map((font) => font.variable).join(" ");
