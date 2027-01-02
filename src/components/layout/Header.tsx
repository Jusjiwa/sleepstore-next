// Kop van de site. Telefoon en tablet: menu, logo, mand; deze regel blijft staan bij scrollen. Vanaf 1100 px: logo,
// menu met megamenu, en rechts account, zoeken en mand. De regel met recensies en USP's eronder scrolt gewoon weg.
import { menuPunten } from "@/lib/view/menu";
import { AccountKnop } from "../account/AccountKnop";
import { UspRegel } from "../blokken/UspRij";
import { ZoekIcoon } from "../zoeken/ZoekKnop";
import { CartButton } from "./CartButton";
import { Logo } from "./Logo";
import { Megamenu } from "./Megamenu";
import { TelefoonMenu } from "./TelefoonMenu";

export async function Header({ logoVooraf }: { logoVooraf?: boolean }) {
  const punten = await menuPunten();
  return (
    <>
      <header className="z-40 border-b border-line bg-paper max-kop:sticky max-kop:top-0 kop:relative">
        <div className="inhoud grid h-15 grid-cols-[1fr_auto_1fr] items-center kop:hidden">
          <TelefoonMenu punten={punten} />
          <Logo className="h-7.75 w-31" eerst vooraf={logoVooraf} />
          <CartButton className="-mr-2.5 justify-self-end" />
        </div>
        <div className="inhoud hidden h-19.75 items-center justify-between kop:flex">
          <div className="kop:w-41 vol:w-58">
            <Logo className="h-10.25 w-40.75" eerst vooraf={logoVooraf} />
          </div>
          <Megamenu punten={punten} />
          <div className="-mr-2 flex items-center justify-end kop:w-41 vol:w-58">
            <AccountKnop />
            <ZoekIcoon />
            <CartButton className="-mx-0.5 [&>span]:right-1" />
          </div>
        </div>
      </header>
      <UspRegel />
    </>
  );
}
