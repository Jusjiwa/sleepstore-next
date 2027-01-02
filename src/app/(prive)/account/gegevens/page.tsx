import { GegevensDeel } from "@/components/account/GegevensDeel";
import { klantVan } from "@/components/account/omzetten";
import { Accountpagina, accountMetadata, haalKlant } from "../delen";

export const metadata = accountMetadata("Je gegevens");

async function inhoud() {
  const me = await haalKlant();
  return me && <GegevensDeel klant={klantVan(me)} />;
}

export default function Pagina() {
  return <Accountpagina deel="gegevens" inhoud={inhoud} />;
}
