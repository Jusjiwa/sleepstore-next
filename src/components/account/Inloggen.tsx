"use client";
// Inloggen met een code, als pop-up (bij afrekenen) of als pagina. Inloggen en een account maken is één route: nergens
// blijkt of een nummer of mailadres al bekend is. Elke stap gaat via onStap naar de server (POST /api/account/login);
// de vormen zijn die van src/lib/server/login.ts.
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { SITE } from "@/config/site";
import { phoneProblem } from "@/lib/phone";
import type { LoginInput, LoginResult } from "@/lib/server/login";
import { veldFout } from "@/lib/view/afrekenen";
import { Heading } from "../Heading";
import { ChevronRightIcon, FoutIcon } from "../Icons";
import { CodeVeld } from "../ui/CodeVeld";
import { Knop } from "../ui/Knop";
import { Paneel } from "../ui/Paneel";
import { TelefoonVeld } from "../ui/TelefoonVeld";
import { TekstVeld } from "../ui/Velden";
import { WhatsAppKnop } from "../ui/WhatsAppKnop";
import { onthoudIngelogd } from "./sessie";
import { useFoutFocus } from "./useFoutFocus";
import { useWacht } from "./useWacht";

/**
 * nummer, mail: waar de code heen moet. code: zes cijfers. vraagnummer: ingelogd per mail, nummer nog onbekend.
 * naam: nieuwe klant. bewijs: extra controle, met de drie manieren bewijsmail, bewijsorder en opnieuw beginnen (naam).
 */
type Stap = "nummer" | "mail" | "code" | "vraagnummer" | "naam" | "bewijs" | "bewijsmail" | "bewijsorder";
export type StuurStap = (stap: LoginInput) => Promise<LoginResult>;

const STORING: LoginResult = { ok: false, code: "storing", message: "Er ging iets mis. Probeer het opnieuw.", status: 503 };
const TE_VAAK = "Te veel pogingen. Probeer het over een paar minuten opnieuw.";
/** Na zoveel verkeerde bestelnummers stuurt het scherm naar een andere manier; de server telt zelf ook. */
const MAX_BESTELNUMMER = 3;
/** Zoveel keer mag een code fout zijn. Daarna zegt de server hetzelfde als bij een gewone fout, maar helpt alleen een nieuwe code. */
const MAX_CODE = 5;

/** "+597 8123456" wordt "+597 812 3456", zoals in het ontwerp. */
const leesbaar = (nummer: string) => nummer.replace(/^(\+597) 0?(\d{3})(\d{4})$/, "$1 $2 $3");
/** Wat iemand typte voordat het script er was, kent React nog niet: geef het door alsof het nu getypt wordt. */
const neemOver = (formulier: HTMLFormElement | null) =>
  formulier?.querySelectorAll("input").forEach((veld) => {
    const { value } = veld;
    if (!value || veld.type === "checkbox") return;
    veld.value = ""; // zonder deze stap ziet React geen verschil
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(veld, value);
    veld.dispatchEvent(new Event("input", { bubbles: true }));
  });
const linkKnop = "text-tekst streep min-h-11 text-left font-medium";
const Hulp = () => (
  <p className="letter-klein text-muted">
    Kom je er niet uit? Bel{" "}
    <a href={`tel:${SITE.phone.tel}`} className="streep relative after:absolute after:-inset-x-1 after:-inset-y-3">
      {SITE.phone.display}
    </a>{" "}
    of kom langs in de winkel.
  </p>
);

export interface InlogInhoud {
  kop: string;
  regel: ReactNode;
  formulier: ReactNode;
  onder: ReactNode;
  /** Na elke stap gaat de focus hierheen. */
  kopRef: RefObject<HTMLDivElement | null>;
}

function useInloggen({ onStap, onKlaar, landen = ["597", "31"], wa = true }: InlogProps): InlogInhoud {
  const id = useId();
  const [gekozen, setStap] = useState<Stap>("nummer");
  // wa kan pas na het openen bekend worden. Zonder WhatsApp is er geen stap met alleen een nummer.
  const stap = !wa && gekozen === "nummer" ? "mail" : gekozen;
  const [kanaal, setKanaal] = useState<"wa" | "mail">(wa ? "wa" : "mail");
  const [nummer, setNummer] = useState("");
  const [mail, setMail] = useState("");
  const [code, setCode] = useState("");
  const [order, setOrder] = useState("");
  const [naam, setNaam] = useState({ voor: "", achter: "" });
  const [mag, setMag] = useState({ wa: false, mail: false });
  const [bewijs, setBewijs] = useState<"" | "keuze" | "na bestelnummer">("");
  const [fout, setFout] = useState<Partial<Record<"nummer" | "mail" | "code" | "order" | "voor" | "achter" | "naam", string>>>({});
  const [op, setOp] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [gestuurd, setGestuurd] = useState(0);
  const [misCode, setMisCode] = useState(0);
  const [misOrder, setMisOrder] = useState(0);
  const [wacht, setWacht] = useWacht();
  const formulier = useFoutFocus(fout);
  useEffect(() => neemOver(formulier.current), [formulier]);
  const kopRef = useRef<HTMLDivElement>(null);
  const vorige = useRef(stap);
  useEffect(() => {
    if (vorige.current === stap) return;
    vorige.current = stap;
    // Bij de code staat de focus al in het vakje: dan biedt de telefoon de code uit het bericht meteen aan.
    if (stap !== "code") kopRef.current?.focus();
  }, [stap]);

  /** Een nummer uit een land zonder WhatsApp berichten: dan vraagt hetzelfde scherm om een mailadres. */
  const landbekend = !nummer.startsWith("+") || landen.some((l) => nummer.startsWith(`+${l}`));
  const perMail = stap === "nummer" && !landbekend;

  const naar = (s: Stap) => {
    setFout({});
    setStap(s);
  };
  const vraag = async (input: LoginInput) => {
    setBezig(true);
    setFout({});
    const r = await onStap(input).catch(() => STORING);
    setBezig(false);
    return r;
  };
  const verwerk = (r: LoginResult & { ok: true }) => {
    if (r.step === "done") {
      onthoudIngelogd(true);
      return onKlaar();
    }
    if (r.step === "proof") {
      // Na een goed bestelnummer nog steeds "proof": dan is er alleen nog een code per mail nodig.
      const na = stap === "bewijsorder";
      setBewijs(na ? "na bestelnummer" : "keuze");
      return naar(na ? "bewijsmail" : "bewijs");
    }
    if (r.step === "name") {
      setNaam({ voor: r.firstName ?? naam.voor, achter: r.lastName ?? naam.achter });
      return naar(kanaal === "mail" && !bewijs && !nummer ? "vraagnummer" : "naam");
    }
  };

  const stuurCode = async (via: "wa" | "mail") => {
    const doel = via === "wa" ? nummer : mail;
    const mis = via === "wa" ? phoneProblem(nummer) && "Vul een geldig nummer in." : veldFout.email(mail);
    if (perMail && phoneProblem(nummer)) return setFout({ nummer: "Vul een geldig nummer in." });
    const plek = via === "wa" ? "nummer" : "mail";
    if (mis) return setFout({ [plek]: mis });
    setCode(""); // meteen, niet pas na het antwoord: anders valt weg wat iemand intussen typt
    const r = await vraag({ step: "start", channel: via, target: doel.trim() });
    if (r.ok && r.step === "code") {
      setKanaal(via);
      setOp(false);
      setMisCode(0);
      setGestuurd((n) => (stap === "code" ? n + 1 : 1));
      setWacht(r.resendIn);
      return naar("code");
    }
    if (r.ok) return;
    if (r.code === "ssc_resend") {
      // Er is net een code gestuurd en die werkt nog.
      setWacht(r.retryAfter ?? 30);
      setKanaal(via);
      return naar("code");
    }
    const tekst = r.status === 429 ? TE_VAAK : r.code === "ssc_phone" ? "Vul een geldig nummer in." : r.message;
    setFout({ [stap === "code" ? "code" : plek]: tekst });
  };

  const verstuur = async (e: FormEvent) => {
    e.preventDefault();
    if (bezig) return;
    if (stap === "nummer" || stap === "mail" || stap === "bewijsmail") return stuurCode(stap === "nummer" && !perMail ? "wa" : "mail");
    if (stap === "code") {
      if (op) return stuurCode(kanaal);
      if (code.length < 6) return setFout({ code: "Vul de 6 cijfers van je code in." });
      const r = await vraag({ step: "verify", code });
      if (r.ok) return verwerk(r);
      const fouten = misCode + (r.code === "ssc_code" ? 1 : 0);
      const teVaak = r.status === 429 || fouten >= MAX_CODE;
      const uit = teVaak || r.code === "ssc_expired";
      setMisCode(fouten);
      setOp(uit);
      if (uit) setCode("");
      return setFout({ code: teVaak ? "Te veel pogingen. Vraag een nieuwe code aan." : r.code === "ssc_code" ? "Deze code klopt niet. Probeer het opnieuw." : r.message });
    }
    if (stap === "bewijsorder") {
      if (!order.trim()) return setFout({ order: "Vul je bestelnummer in." });
      const r = await vraag({ step: "order", order: order.trim().replace(/^#/, "") });
      if (r.ok) return verwerk(r);
      if (r.code === "ssc_order") {
        setMisOrder(misOrder + 1);
        return setFout({ order: "Dit bestelnummer klopt niet." });
      }
      if (r.status === 429) setMisOrder(MAX_BESTELNUMMER);
      return setFout({ order: r.message });
    }
    if (stap === "vraagnummer") return phoneProblem(nummer) ? setFout({ nummer: "Vul een geldig nummer in." }) : naar("naam");
    if (stap === "naam") {
      const nieuw = { voor: veldFout.voornaam(naam.voor), achter: veldFout.achternaam(naam.achter), mail: mail && veldFout.email(mail) ? veldFout.email(mail) : undefined };
      if (Object.values(nieuw).some(Boolean)) return setFout(nieuw);
      const r = await vraag({
        step: "complete",
        firstName: naam.voor.trim(),
        lastName: naam.achter.trim(),
        ...(mail && kanaal === "wa" && { email: mail.trim() }),
        ...(nummer && kanaal === "mail" && !bewijs && { phone: nummer }),
        waMarketing: mag.wa,
        mailMarketing: mag.mail && !!mail,
      });
      return r.ok ? verwerk(r) : setFout({ naam: r.status === 429 ? TE_VAAK : r.message });
    }
  };

  const mis = Object.values(fout).some(Boolean);
  const nummerveld = (label = "WhatsApp nummer") => <TelefoonVeld id={`${id}nummer`} label={label} beginNummer={nummer.replace(/^\+\d+ /, "")} beginCode={nummer.match(/^\+\d+/)?.[0]} onWaarde={setNummer} fout={fout.nummer} />;
  const mailveld = (hulp?: ReactNode) => <TekstVeld id={`${id}mail`} name="email" label="E-mailadres" bij={hulp} type="email" inputMode="email" autoComplete="email" maxLength={120} value={mail} onChange={(e) => setMail(e.target.value)} fout={fout.mail} />;
  const mailknop = (
    <Knop type="submit" vol bezig={bezig}>
      Stuur code per mail
    </Knop>
  );
  const anders = (
    <button type="button" onClick={() => naar("bewijs")} className={linkKnop}>
      Kies een andere manier
    </button>
  );
  const wissel = (via: "wa" | "mail") => (
    <button type="button" onClick={() => naar(via === "wa" ? "nummer" : "mail")} className={linkKnop}>
      {via === "wa" ? "Liever via WhatsApp" : "Liever per mail"}
    </button>
  );
  const vak = (sleutel: "wa" | "mail", tekst: string) => (
    <label className="letter-klein flex min-h-11 cursor-pointer items-center gap-2">
      <input type="checkbox" checked={mag[sleutel]} onChange={(e) => setMag({ ...mag, [sleutel]: e.target.checked })} className="size-5 shrink-0" />
      {tekst}
    </label>
  );

  const inhoud: Record<Stap, () => Omit<InlogInhoud, "kopRef">> = {
    nummer: () => ({
      kop: "Inloggen",
      regel: null,
      formulier: (
        <>
          {nummerveld()}
          {perMail ? (
            <>
              <p className="letter-klein -mt-2 text-muted">Voor dit nummer sturen we de code per mail.</p>
              {mailveld()}
              {mailknop}
            </>
          ) : (
            <>
              <WhatsAppKnop tekst="Stuur code via WhatsApp" vol bezig={bezig} knop={{ type: "submit" }} />
              {wissel("mail")}
            </>
          )}
          {mis || perMail ? <Hulp /> : <p className="letter-klein text-muted">Nog geen account? Vul je nummer in, dan maken we er een.</p>}
        </>
      ),
      onder: null,
    }),
    mail: () => ({
      kop: "Inloggen",
      regel: null,
      formulier: (
        <>
          {mailveld()}
          {mailknop}
          {wa && wissel("wa")}
          <Hulp />
        </>
      ),
      onder: null,
    }),
    code: () => ({
      kop: "Vul je code in",
      regel: (
        <>
          {bewijs ? "Als dit adres bij ons bekend is, krijg je een code." : kanaal === "wa" ? `We stuurden een code via WhatsApp naar ${leesbaar(nummer)}.` : "We stuurden een code naar dit adres."}{" "}
          <button type="button" onClick={() => naar(bewijs ? "bewijsmail" : kanaal === "wa" || !landbekend ? "nummer" : "mail")} className="streep relative text-ink after:absolute after:-inset-x-1 after:-inset-y-2.5">
            {kanaal === "wa" ? "Wijzig nummer" : "Wijzig e-mailadres"}
          </button>
        </>
      ),
      formulier: (
        <>
          <CodeVeld key={gestuurd} id={`${id}code`} eerst autoFocus waarde={code} onWaarde={setCode} fout={fout.code} />
          {gestuurd > 2 && kanaal === "wa" ? (
            <p className="letter-tekst">Komt de code niet aan? {wissel("mail")}</p>
          ) : (
            kanaal === "wa" && !fout.code && <p className="letter-klein text-muted">De code is 10 minuten geldig.</p>
          )}
          {op ? (
            kanaal === "wa" ? (
              <WhatsAppKnop tekst="Stuur nieuwe code" vol bezig={bezig} knop={{ type: "submit" }} />
            ) : (
              <Knop type="submit" vol bezig={bezig}>
                Stuur nieuwe code
              </Knop>
            )
          ) : (
            <Knop type="submit" vol bezig={bezig}>
              Inloggen
            </Knop>
          )}
          {wacht > 0 ? (
            <p className="letter-klein text-muted">{`Opnieuw sturen kan over ${wacht} ${wacht === 1 ? "seconde" : "seconden"}`}</p>
          ) : (
            !op && (
              <button type="button" disabled={bezig} onClick={() => stuurCode(kanaal)} className={linkKnop}>
                Stuur opnieuw
              </button>
            )
          )}
          {bewijs ? anders : kanaal === "wa" ? gestuurd <= 2 && wissel("mail") : wa && landbekend && wissel("wa")}
        </>
      ),
      onder: (
        <>
          <p className="letter-klein text-muted">Wij vragen nooit om je code.</p>
          {(mis || kanaal === "mail") && !bewijs && <Hulp />}
        </>
      ),
    }),
    vraagnummer: () => ({
      kop: "Vul je nummer in",
      regel: null,
      formulier: (
        <>
          {nummerveld()}
          <Knop type="submit" vol>
            Verder
          </Knop>
        </>
      ),
      onder: null,
    }),
    naam: () => ({
      kop: "Hoe heet je?",
      regel: null,
      formulier: (
        <>
          <TekstVeld id={`${id}voor`} name="voornaam" label="Voornaam" autoComplete="given-name" maxLength={60} value={naam.voor} onChange={(e) => setNaam({ ...naam, voor: e.target.value })} fout={fout.voor} />
          <TekstVeld id={`${id}achter`} name="achternaam" label="Achternaam" autoComplete="family-name" maxLength={60} value={naam.achter} onChange={(e) => setNaam({ ...naam, achter: e.target.value })} fout={fout.achter} />
          {kanaal === "wa" && mailveld("niet verplicht")}
          <div>
            {mail && vak("mail", "Ja, SleepStore mag mij aanbiedingen mailen")}
            {vak("wa", "Ja, SleepStore mag mij aanbiedingen sturen via WhatsApp")}
          </div>
          {fout.naam && (
            <p role="alert" className="letter-klein flex gap-2 font-bold text-accent">
              <FoutIcon className="size-5 shrink-0" />
              {fout.naam}
            </p>
          )}
          <Knop type="submit" vol bezig={bezig}>
            Klaar
          </Knop>
        </>
      ),
      onder: null,
    }),
    bewijs: () => ({
      kop: "Nog één controle",
      regel: "Zo weten we zeker dat jij het bent.",
      formulier: (
        <ul className="grid gap-3">
          {(
            [
              ["Stuur een code naar mijn e-mailadres", "bewijsmail"],
              ["Vul een oud bestelnummer in", "bewijsorder"],
              ["Begin met een nieuw account", "naam"],
            ] as const
          )
            .filter(([, s]) => s !== "bewijsorder" || misOrder < MAX_BESTELNUMMER)
            .map(([tekst, s]) => (
              <li key={s}>
                <button type="button" onClick={() => naar(s)} className="letter-tekst flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line px-4 py-2 text-left focus-visible:rounded-xl muis:bg-sand">
                  {tekst}
                  <ChevronRightIcon className="size-4" />
                </button>
              </li>
            ))}
        </ul>
      ),
      onder: null,
    }),
    bewijsmail: () => ({
      kop: "Nog één controle",
      regel: bewijs === "na bestelnummer" ? "Voor deze bestelling hebben we een code per mail nodig. Vul je e-mailadres in." : null,
      formulier: (
        <>
          {mailveld()}
          {mailknop}
          {anders}
        </>
      ),
      onder: null,
    }),
    bewijsorder: () =>
      misOrder >= MAX_BESTELNUMMER
        ? {
            kop: "Nog één controle",
            regel: null,
            formulier: (
              <>
                <p role="alert" className="letter-klein flex gap-2 font-bold text-accent">
                  <FoutIcon className="size-5 shrink-0" />
                  Te veel pogingen. Kies een andere manier.
                </p>
                <Knop vol onClick={() => naar("bewijs")}>
                  Kies een andere manier
                </Knop>
                <Hulp />
              </>
            ),
            onder: null,
          }
        : {
            kop: "Nog één controle",
            regel: null,
            formulier: (
              <>
                <TekstVeld id={`${id}order`} label="Bestelnummer" inputMode="numeric" autoComplete="off" maxLength={20} value={order} onChange={(e) => setOrder(e.target.value)} fout={fout.order} />
                <Knop type="submit" vol bezig={bezig}>
                  Controleer
                </Knop>
                {anders}
              </>
            ),
            onder: null,
          },
  };
  const nu = inhoud[stap]();
  return {
    ...nu,
    kopRef,
    formulier: (
      // action vangt wie al verstuurt terwijl de pagina nog laadt: React bewaart dat en speelt het daarna af.
      <form ref={formulier} noValidate action={() => formulier.current?.requestSubmit()} onSubmit={verstuur} className="grid gap-4">
        <p role="status" className="sr-only">
          {stap === "code" && nu.kop}
        </p>
        {nu.formulier}
      </form>
    ),
  };
}

export interface InlogProps {
  onStap: StuurStap;
  /** Ingelogd. Bij afrekenen gaat het venster dicht en blijft alles staan, op de pagina opent Mijn account. */
  onKlaar: () => void;
  /** Landcodes die een code via WhatsApp kunnen krijgen (GET /auth/methods). */
  landen?: string[];
  /** false: WhatsApp staat uit, dan begint het scherm bij het mailadres. */
  wa?: boolean;
}

const Kopvak = ({ plek, children }: { plek: RefObject<HTMLDivElement | null>; children: ReactNode }) => (
  <div ref={plek} tabIndex={-1} className="outline-none!">
    {children}
  </div>
);

/**
 * Pop-up, overal dezelfde: kop van de site, afrekenen, winkelmand en betaalscherm. klaar: wat er na het inloggen in de
 * pop-up staat; zonder klaar sluit wie hem opende hem zelf in onKlaar.
 */
export function InlogVenster({ open, onSluit, klaar, ...rest }: InlogProps & { open: boolean; onSluit: () => void; klaar?: { kop: string; inhoud: ReactNode } }) {
  const [af, setAf] = useState(false);
  const stap = useInloggen({
    ...rest,
    onKlaar: () => {
      setAf(true);
      rest.onKlaar();
    },
  });
  const { kopRef } = stap;
  const inhoud = useRef<HTMLDivElement>(null);
  const toonKlaar = af && klaar;
  useEffect(() => {
    if (open) inhoud.current?.querySelector("input")?.focus();
  }, [open]);
  useEffect(() => {
    if (toonKlaar) kopRef.current?.focus();
  }, [toonKlaar, kopRef]);
  const kop = toonKlaar ? klaar.kop : stap.kop;
  return (
    <Paneel smal open={open} onSluit={onSluit} label={kop}>
      {/* Deze pop-up staat ook op winkelpagina's: een opname van Hotjar mag het nummer en mailadres nooit laten zien. */}
      <div ref={inhoud} data-hj-suppress="">
        <Kopvak plek={kopRef}>
          <Heading className="font-display text-2xl leading-8 -mt-12.5 mb-6 pr-12">{kop}</Heading>
        </Kopvak>
        {toonKlaar ? (
          klaar.inhoud
        ) : (
          // Een volgende stap vaagt kort in; de kop en de focus wisselen meteen.
          <div key={kop} className="verschijn grid gap-4">
            {stap.regel && <p className="letter-tekst text-muted">{stap.regel}</p>}
            {stap.formulier}
            {stap.onder}
          </div>
        )}
      </div>
    </Paneel>
  );
}

/** De pagina Mijn account voor wie niet is ingelogd. */
export function InlogPagina(props: InlogProps) {
  const { kop, regel, formulier, onder, kopRef } = useInloggen(props);
  const begin = kop === "Inloggen";
  return (
    <div className="mx-auto mt-2 max-w-140 md:mt-4 md:[&_form]:gap-6 md:[&>p>button]:block">
      <Kopvak plek={kopRef}>
        <Heading as="h1" className="letter-sectie">
          {kop}
        </Heading>
      </Kopvak>
      <p className="letter-tekst mt-2 text-muted">{regel ?? (begin ? "Bekijk je punten en bestellingen." : null)}</p>
      <div className="mt-6 rounded-xl border border-line px-4 py-6 md:mt-10 md:p-8">{formulier}</div>
      <div className="mt-6 grid gap-4 md:mt-10">{onder ?? (begin && <p className="letter-tekst text-muted">Bestellen kan ook zonder account.</p>)}</div>
    </div>
  );
}
