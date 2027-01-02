"use client";
// Gegevens bekijken en wijzigen. Naam opslaan kan direct; nummer en mailadres wijzigen gaat met een code.
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { SITE } from "@/config/site";
import { phoneProblem } from "@/lib/phone";
import type { LoginResult } from "@/lib/server/login";
import { veldFout } from "@/lib/view/afrekenen";
import { Heading } from "../Heading";
import { CheckIcon, FoutIcon } from "../Icons";
import { CodeVeld } from "../ui/CodeVeld";
import { Knop } from "../ui/Knop";
import { Paneel } from "../ui/Paneel";
import { TelefoonVeld } from "../ui/TelefoonVeld";
import { TekstVeld } from "../ui/Velden";
import { WhatsAppKnop } from "../ui/WhatsAppKnop";
import { AccountKaart } from "./AccountKader";
import type { StuurStap } from "./Inloggen";
import { useFoutFocus } from "./useFoutFocus";

export interface Klant {
  voornaam: string;
  achternaam: string;
  /** Zoals het op het scherm komt: "+597 812 3456". Leeg: nog geen nummer. */
  telefoon: string;
  bevestigd: boolean;
  email: string;
}

const Foutregel = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="letter-klein flex gap-2 font-bold text-accent">
    <FoutIcon className="size-5 shrink-0" />
    {children}
  </p>
);
const STORING: LoginResult = { ok: false, code: "storing", message: "Er ging iets mis. Probeer het opnieuw.", status: 503 };
const TE_VAAK = "Te veel pogingen. Probeer het over een paar minuten opnieuw.";
/** Waarom er geen code is gestuurd. Net gevraagd (ssc_resend): de server zegt hoe lang wachten is. */
const waarom = (r: LoginResult & { ok: false }) => (r.status === 429 && r.code !== "ssc_resend" ? TE_VAAK : r.message);
const FOUTE_CODE = "Deze code klopt niet. Probeer het opnieuw.";
/** Altijd te zien bij een code: na vijf fouten zegt de server niets anders dan "klopt niet". */
const NieuweCode = ({ bezig, onStuur, children }: { bezig: boolean; onStuur: () => void; children: ReactNode }) => (
  <button type="button" disabled={bezig} onClick={onStuur} className="text-tekst streep min-h-11 justify-self-start text-left font-medium">
    {children}
  </button>
);
const Veilig = () => <p className="letter-klein text-muted">Wij vragen nooit om je code.</p>;
const Kop = ({ children }: { children: string }) => <Heading className="font-display text-2xl leading-8 -mt-12.5 mb-6 pr-12">{children}</Heading>;

/** Eerst het nieuwe nummer, dan twee codes: op het nieuwe en op het oude nummer (of per mail). */
function NummerWijzigen({ klant, bevestigen, onStap, onKlaar }: { klant: Klant; /** Hetzelfde nummer, alleen nog bevestigen. */ bevestigen: boolean; onStap: StuurStap; onKlaar: () => void }) {
  const id = useId();
  const [nummer, setNummer] = useState(bevestigen ? klant.telefoon : "");
  const [codes, setCodes] = useState<{ oud: boolean; via: "old" | "mail" } | null>(null);
  const [nieuw, setNieuw] = useState("");
  const [oud, setOud] = useState("");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<{ nieuw?: string; oud?: string; algemeen?: string }>({});
  const formulier = useFoutFocus(fout);

  const stuur = async (via: "old" | "mail") => {
    if (phoneProblem(nummer)) return setFout({ nieuw: "Vul een geldig nummer in." });
    setBezig(true);
    setFout({});
    const r = await onStap({ step: "phone_start", phone: nummer, via }).catch(() => STORING);
    setBezig(false);
    if (r.ok && r.step === "code") {
      setCodes({ oud: !!r.needsOld, via });
      setNieuw("");
      setOud("");
    } else if (!r.ok) setFout({ [codes ? "algemeen" : "nieuw"]: waarom(r) });
  };
  const verstuur = async (e: FormEvent) => {
    e.preventDefault();
    if (bezig) return;
    if (!codes) return stuur("old");
    const leeg = "Vul de 6 cijfers van je code in.";
    const mis = { ...(nieuw.length < 6 && { nieuw: leeg }), ...(codes.oud && oud.length < 6 && { oud: leeg }) };
    if (Object.keys(mis).length) return setFout(mis);
    setBezig(true);
    setFout({});
    const r = await onStap({ step: "phone_confirm", newCode: nieuw, ...(codes.oud && { oldCode: oud }) }).catch(() => STORING);
    setBezig(false);
    if (r.ok) return onKlaar();
    const tekst = r.code === "ssc_code" ? FOUTE_CODE : r.status === 429 ? "Te veel pogingen. Vraag een nieuwe code aan." : r.message;
    setFout({ [r.field === "old" ? "oud" : r.field === "new" || r.code === "ssc_code" ? "nieuw" : "algemeen"]: tekst });
  };

  return (
    <>
      <Kop>{codes ? (codes.oud ? "Vul je codes in" : "Vul je code in") : bevestigen ? "Nummer bevestigen" : "Nummer wijzigen"}</Kop>
      <form ref={formulier} noValidate onSubmit={verstuur} className="grid gap-4">
        {!codes ? (
          <>
            {bevestigen ? <p className="letter-tekst text-muted">{`We sturen een code naar ${klant.telefoon}.`}</p> : <TelefoonVeld id={`${id}nummer`} label="Nieuw WhatsApp nummer" onWaarde={setNummer} fout={fout.nieuw} />}
            {bevestigen && fout.nieuw && <Foutregel>{fout.nieuw}</Foutregel>}
            <WhatsAppKnop tekst={bevestigen ? "Stuur code via WhatsApp" : "Stuur codes via WhatsApp"} vol bezig={bezig} knop={{ type: "submit" }} />
          </>
        ) : (
          <>
            <CodeVeld id={`${id}nieuw`} label={codes.oud ? "Code op je nieuwe nummer" : "Code"} eerst autoFocus waarde={nieuw} onWaarde={setNieuw} fout={fout.nieuw} />
            {codes.oud && (
              <>
                <CodeVeld key={codes.via} id={`${id}oud`} label={codes.via === "mail" ? "Code uit je mail" : "Code op je oude nummer"} waarde={oud} onWaarde={setOud} fout={fout.oud} />
                {codes.via === "old" && (
                  <p className="letter-klein -mt-2 text-muted">
                    Oude nummer niet meer in gebruik?{" "}
                    {klant.email ? (
                      <button type="button" disabled={bezig} onClick={() => stuur("mail")} className="streep relative block text-ink after:absolute after:-inset-x-1 after:-bottom-3 after:top-0">
                        Stuur de code per mail
                      </button>
                    ) : (
                      <>
                        Bel{" "}
                        <a href={`tel:${SITE.phone.tel}`} className="streep relative after:absolute after:-inset-x-1 after:-inset-y-3">
                          {SITE.phone.display}
                        </a>{" "}
                        of kom langs in de winkel.
                      </>
                    )}
                  </p>
                )}
              </>
            )}
            {fout.algemeen && <Foutregel>{fout.algemeen}</Foutregel>}
            <Knop type="submit" vol bezig={bezig}>
              {bevestigen ? "Nummer bevestigen" : "Nummer wijzigen"}
            </Knop>
            <NieuweCode bezig={bezig} onStuur={() => stuur(codes.via)}>{codes.oud ? "Stuur nieuwe codes" : "Stuur nieuwe code"}</NieuweCode>
            <Veilig />
          </>
        )}
      </form>
    </>
  );
}

/** LET OP: niet getekend. Zelfde opzet als nummer wijzigen, met één code naar het nieuwe adres. */
function MailWijzigen({ onStap, onKlaar }: { onStap: StuurStap; onKlaar: () => void }) {
  const id = useId();
  const [mail, setMail] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [fouten, zetFouten] = useState<{ fout?: string }>({});
  const { fout } = fouten;
  const setFout = (fout?: string) => zetFouten({ fout });
  const [bezig, setBezig] = useState(false);
  const formulier = useFoutFocus(fouten);
  const stuur = async () => {
    setBezig(true);
    const r = await onStap({ step: "email_start", email: mail.trim() }).catch(() => STORING);
    setBezig(false);
    if (!r.ok) return setFout(waarom(r));
    setFout();
    setCode("");
  };
  const verstuur = async (e: FormEvent) => {
    e.preventDefault();
    if (bezig) return;
    const mis = code === null ? veldFout.email(mail) : code.length < 6 ? "Vul de 6 cijfers van je code in." : undefined;
    setFout(mis);
    if (mis) return;
    if (code === null) return stuur();
    setBezig(true);
    const r = await onStap({ step: "email_confirm", code }).catch(() => STORING);
    setBezig(false);
    if (!r.ok) return setFout(r.code === "ssc_code" ? FOUTE_CODE : r.status === 429 ? "Te veel pogingen. Vraag een nieuwe code aan." : r.message);
    onKlaar();
  };
  return (
    <>
      <Kop>{code === null ? "E-mailadres wijzigen" : "Vul je code in"}</Kop>
      <form ref={formulier} noValidate onSubmit={verstuur} className="grid gap-4">
        {code === null ? (
          <TekstVeld id={`${id}mail`} label="Nieuw e-mailadres" type="email" inputMode="email" autoComplete="email" maxLength={120} value={mail} onChange={(e) => setMail(e.target.value)} fout={fout} />
        ) : (
          <>
            <p className="letter-tekst text-muted">We stuurden een code naar dit adres.</p>
            <CodeVeld id={`${id}code`} eerst autoFocus waarde={code} onWaarde={setCode} fout={fout} />
          </>
        )}
        <Knop type="submit" vol bezig={bezig}>
          {code === null ? "Stuur code per mail" : "E-mailadres wijzigen"}
        </Knop>
        {code !== null && (
          <>
            <NieuweCode bezig={bezig} onStuur={stuur}>
              Stuur nieuwe code
            </NieuweCode>
            <Veilig />
          </>
        )}
      </form>
    </>
  );
}

const Vast = ({ naam, bij, waarde, wijzig, onWijzig, children }: { naam: string; bij?: string; waarde: string; wijzig: string; onWijzig: () => void; children?: ReactNode }) => (
  <div className="min-w-0">
    <p className="letter-knop">
      {naam}
      {bij && <span className="letter-klein text-muted"> {bij}</span>}
    </p>
    <div className="mt-2 flex min-h-11 items-center justify-between gap-4">
      <span className={`letter-tekst min-w-0 break-words ${waarde ? "" : "text-muted"}`}>{waarde || "Nog niet ingevuld"}</span>
      <button type="button" aria-haspopup="dialog" aria-label={waarde ? wijzig : `${naam} toevoegen`} onClick={onWijzig} className="text-tekst streep min-h-11 font-medium">
        {waarde ? "Wijzig" : "Toevoegen"}
      </button>
    </div>
    {children}
  </div>
);

export function GegevensKaart({ klant, onOpslaan, onStap, onGewijzigd }: { klant: Klant; /** Geeft null als het gelukt is, anders een zin voor de klant. */ onOpslaan: (naam: { voornaam: string; achternaam: string }) => Promise<string | null>; onStap: StuurStap; /** Nummer of mailadres is gewijzigd: haal de klant opnieuw op. */ onGewijzigd: () => void }) {
  const id = useId();
  const [voornaam, setVoornaam] = useState(klant.voornaam);
  const [achternaam, setAchternaam] = useState(klant.achternaam);
  const [fout, setFout] = useState<{ voor?: string; achter?: string; algemeen?: string }>({});
  const formulier = useFoutFocus(fout);
  const [stand, setStand] = useState<"rust" | "bezig" | "klaar">("rust");
  const [venster, setVenster] = useState<"nummer" | "bevestigen" | "mail" | null>(null);
  /** Welke inhoud er staat terwijl het venster dichtgaat, en een nieuw begin bij elk openen. */
  const [inhoud, setInhoud] = useState<{ soort: "nummer" | "bevestigen" | "mail"; keer: number }>({ soort: "nummer", keer: 0 });
  const open = (soort: "nummer" | "bevestigen" | "mail") => {
    setInhoud((i) => ({ soort, keer: i.keer + 1 }));
    setVenster(soort);
  };
  const vensterinhoud = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (venster) vensterinhoud.current?.querySelector<HTMLElement>("input, button[type=submit]")?.focus();
  }, [venster]);
  const klaar = () => {
    setVenster(null);
    setStand("klaar");
    onGewijzigd();
  };
  const bewaar = async (e: FormEvent) => {
    e.preventDefault();
    const mis = { voor: veldFout.voornaam(voornaam), achter: veldFout.achternaam(achternaam) };
    setFout(mis);
    if (mis.voor || mis.achter || stand === "bezig") return;
    setStand("bezig");
    const r = await onOpslaan({ voornaam: voornaam.trim(), achternaam: achternaam.trim() }).catch(() => "Er ging iets mis. Probeer het opnieuw.");
    setFout({ algemeen: r ?? undefined });
    setStand(r ? "rust" : "klaar");
  };
  return (
    <AccountKaart kop="Je gegevens">
      <form ref={formulier} noValidate onSubmit={bewaar} onChange={() => setStand("rust")} className="mt-4 md:mt-6">
        <div className="grid items-start gap-4 md:gap-y-6 lg:grid-cols-2">
          <TekstVeld id={`${id}voor`} label="Voornaam" autoComplete="given-name" maxLength={60} value={voornaam} onChange={(e) => setVoornaam(e.target.value)} fout={fout.voor} />
          <TekstVeld id={`${id}achter`} label="Achternaam" autoComplete="family-name" maxLength={60} value={achternaam} onChange={(e) => setAchternaam(e.target.value)} fout={fout.achter} />
          <Vast naam="WhatsApp nummer" waarde={klant.telefoon} wijzig="WhatsApp nummer wijzigen" onWijzig={() => open("nummer")}>
            {klant.telefoon && klant.bevestigd && (
              <>
                <p className="letter-klein mt-2 flex items-center gap-1.5 text-bottle">
                  <CheckIcon className="size-4" />
                  Bevestigd
                </p>
                <p className="letter-klein mt-2 text-muted">Wissel je van nummer? Je houdt je bestellingen en punten.</p>
              </>
            )}
            {klant.telefoon && !klant.bevestigd && (
              <p className="letter-klein flex min-h-11 items-center justify-between gap-4 text-muted">
                Nog niet bevestigd
                <button type="button" aria-haspopup="dialog" onClick={() => open("bevestigen")} className="streep min-h-11 text-ink">
                  Bevestig met een code
                </button>
              </p>
            )}
          </Vast>
          <Vast naam="E-mailadres" bij="niet verplicht" waarde={klant.email} wijzig="E-mailadres wijzigen" onWijzig={() => open("mail")} />
        </div>
        {fout.algemeen && (
          <div className="mt-4">
            <Foutregel>{fout.algemeen}</Foutregel>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 md:mt-6">
          <Knop type="submit" soort="tweede" bezig={stand === "bezig"} className="max-md:w-full">
            Opslaan
          </Knop>
          <p role="status" className="letter-klein text-bottle">
            {stand === "klaar" && (
              <span className="flex items-center gap-1.5 max-md:mt-3">
                <CheckIcon className="size-4" />
                Opgeslagen
              </span>
            )}
          </p>
        </div>
      </form>
      <Paneel smal open={venster !== null} onSluit={() => setVenster(null)} label={{ nummer: "Nummer wijzigen", bevestigen: "Nummer bevestigen", mail: "E-mailadres wijzigen" }[inhoud.soort]}>
        <div ref={vensterinhoud}>{inhoud.soort === "mail" ? <MailWijzigen key={inhoud.keer} onStap={onStap} onKlaar={klaar} /> : <NummerWijzigen key={inhoud.keer} klant={klant} bevestigen={inhoud.soort === "bevestigen"} onStap={onStap} onKlaar={klaar} />}</div>
      </Paneel>
    </AccountKaart>
  );
}
