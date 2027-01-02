import { FacebookIcon, GoogleIcon, StoreIcon, WebsiteIcon } from "../Icons";

const klein = "size-4";
/** Het eerste woord van de bron kiest het teken. Trustindex heeft er geen; een onbekende bron is een website. */
function teken(bron: string) {
  const woord = bron.split(",")[0].trim().toLowerCase();
  if (woord === "trustindex") return null;
  if (woord === "facebook") return <FacebookIcon className={`${klein} text-facebook`} />;
  if (woord === "google") return <GoogleIcon className={klein} />;
  if (woord === "winkel") return <StoreIcon className={klein} strokeWidth={2} />;
  return <WebsiteIcon className={klein} strokeWidth={2} />;
}

/** "Facebook, december 2026" met het teken van de bron ervoor. */
export const Bronregel = ({ bron }: { bron: string }) => (
  <p className="letter-klein flex items-center gap-1 text-muted">
    {teken(bron)}
    <span className="truncate">{bron}</span>
  </p>
);
