import { teVerkleinen } from "@/lib/view/bewijs";

const LANGSTE = 2000;
/** Onder deze grootte en maat heeft kleiner maken geen zin: dan gaat het origineel, zonder verlies. */
const KLEIN = 1_000_000;

/**
 * Maakt een foto of schermafbeelding kleiner voor het versturen (JPEG, langste zijde 2000), want een foto van een telefoon is
 * groter dan de server aanneemt. Een pdf of heic gaat ongewijzigd. Kan de browser het bestand niet lezen, dan ook: de server
 * kijkt naar de inhoud en zegt wat er mis is.
 */
export async function verklein(bestand: File): Promise<File> {
  if (!teVerkleinen(bestand)) return bestand;
  try {
    const foto = await createImageBitmap(bestand, { imageOrientation: "from-image" });
    const maat = Math.min(1, LANGSTE / Math.max(foto.width, foto.height));
    if (maat === 1 && bestand.size <= KLEIN) {
      foto.close();
      return bestand;
    }
    const doek = document.createElement("canvas");
    doek.width = Math.round(foto.width * maat);
    doek.height = Math.round(foto.height * maat);
    const pen = doek.getContext("2d");
    if (!pen) return bestand;
    // JPEG kent geen doorzichtig: zonder wit vlak wordt dat zwart.
    pen.fillStyle = "white";
    pen.fillRect(0, 0, doek.width, doek.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(foto, 0, 0, doek.width, doek.height);
    foto.close();
    const kleiner = await new Promise<Blob | null>((klaar) => doek.toBlob(klaar, "image/jpeg", 0.85));
    return kleiner && kleiner.size < bestand.size ? new File([kleiner], bestand.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : bestand;
  } catch {
    return bestand;
  }
}
