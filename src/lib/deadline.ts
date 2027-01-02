// VERVALLEN. Er is geen aftelklok meer: de klant leest "Betaal uiterlijk binnen 3 dagen" (PAYMENT_TERM_DAYS in lib/payment.ts).
// Dit bestand bestaat alleen nog omdat het oude components/PaymentScreen.tsx het inleest. Zonder moment toont dat scherm
// geen termijn. Weggooien zodra het nieuwe betaalscherm er is.

type Gone = (...args: unknown[]) => null;
export const paymentDeadline: Gone = () => null;
export const remainingLabel: Gone = () => null;
export const deadlineLabel: Gone = () => null;
