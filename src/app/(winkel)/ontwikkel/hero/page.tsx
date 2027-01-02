// Controlepagina: de hero van de homepage als het kussen op voorraad is. De andere tekst staat in de demo op de homepage zelf.
import type { Metadata } from "next";
import { Hero } from "@/components/blokken/Hero";
import { heroVoor } from "@/lib/view/home";
import { alleenDemo } from "../delen";

export const metadata: Metadata = { title: "Onderdelen hero", robots: { index: false, follow: false } };

export default function OntwikkelHero() {
  alleenDemo();
  return <Hero {...heroVoor(true)} />;
}
