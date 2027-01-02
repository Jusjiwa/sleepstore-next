// Alle iconen komen uit één pakket: Lucide (lucide-react). Teken geen eigen iconen erbij; kies een icoon uit Lucide,
// zodat lijndikte, maat en vorm overal gelijk zijn. Enige uitzondering: het WhatsApp beeldmerk (een merklogo).
// Decoratief: aria-hidden; de knop of tekst ernaast draagt de betekenis.
import {
  ArrowDownUp,
  Banknote,
  CalendarCheck,
  CircleCheck,
  Cloud,
  Crown,
  Download,
  Droplets,
  Expand,
  FileText,
  Heart,
  PackageCheck,
  PiggyBank,
  Receipt,
  RulerDimensionLine,
  Share2,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Upload,
  ArrowRight,
  Landmark,
  Phone,
  Check,
  House,
  ChevronDown,
  Clock,
  Copy,
  Feather,
  Globe,
  Flower2,
  GermOff,
  Info,
  Layers,
  LoaderCircle,
  Mail,
  MessageCircle,
  CircleAlert,
  MapPin,
  Minus,
  MoveVertical,
  PersonStanding,
  Play,
  Plus,
  Ruler,
  Store,
  Star,
  ThermometerSnowflake,
  Volume2,
  VolumeX,
  Wind,
  X,
  ChevronRight as LChevronRight,
  ChevronLeft as LChevronLeft,
  Search as LSearch,
  UserRound as LUser,
  Gift as LGift,
  ShieldCheck as LShield,
  CreditCard as LCard,
  type LucideIcon,
} from "lucide-react";

type P = { className?: string; strokeWidth?: number };

const icon = (Icon: LucideIcon) =>
  function AppIcon({ className = "h-5 w-5", strokeWidth = 1.8 }: P) {
    return <Icon aria-hidden="true" strokeWidth={strokeWidth} className={`shrink-0 ${className}`} />;
  };

export const CheckIcon = icon(Check);
export const SpinnerIcon = icon(LoaderCircle);
export const ChevronIcon = icon(ChevronDown);
export const ArrowIcon = icon(ArrowRight);
/** "Ga naar" op een klikbare kaart: zwart rondje met wit pijltje. De kaart zelf is de link (class group). */
export const ArrowBadge = ({ className = "" }: P) => (
  <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-white ${className}`}>
    <ArrowIcon className="h-5 w-5 transition-transform duration-200 ease-(--ease-out-expo) group-hover:translate-x-0.5" />
  </span>
);
export const CloseIcon = icon(X);
export const MinusIcon = icon(Minus);
export const PlusIcon = icon(Plus);
export const CopyIcon = icon(Copy);
export const RulerIcon = icon(Ruler);
export const PinIcon = icon(MapPin);
export const MailIcon = icon(Mail);
export const PhoneIcon = icon(Phone);
// Productkenmerken. Lucide heeft geen katoenbol: de bloem op een steel komt daar het dichtst bij.
export const CottonIcon = icon(Flower2);
export const AirIcon = icon(Wind);
export const FeatherIcon = icon(Feather);
export const LayersIcon = icon(Layers);
/** Hoger of lager: pijl omhoog en omlaag (vulling toevoegen of weghalen). */
export const AdjustIcon = icon(MoveVertical);
// Kenmerk over allergie (de tekst zelf staat in config/claims.ts): doorgestreepte kiem, gekozen door de eigenaar.
export const AllergyIcon = icon(GermOff);
// Productpunten, elk met een eigen icoon. De naam in een product verwijst hierheen (components/product/ProductPunten.tsx).
export const SneeuwIcon = icon(Snowflake);
export const HartIcon = icon(Heart);
export const WolkIcon = icon(Cloud);
export const KroonIcon = icon(Crown);
export const RektIcon = icon(Expand);
export const PakketIcon = icon(PackageCheck);
export const MaatIcon = icon(RulerDimensionLine);
export const BiljetIcon = icon(Banknote);
export const DatumIcon = icon(CalendarCheck);
export const DruppelsIcon = icon(Droplets);
export const GlansIcon = icon(Sparkles);
// Sparen, betalen en account
export const SpaarvarkenIcon = icon(PiggyBank);
export const DeelIcon = icon(Share2);
export const UploadIcon = icon(Upload);
export const DownloadIcon = icon(Download);
export const BonIcon = icon(Receipt);
export const BestandIcon = icon(FileText);
export const GeluktIcon = icon(CircleCheck);
export const FilterIcon = icon(SlidersHorizontal);
export const SorteerIcon = icon(ArrowDownUp);
export const InfoIcon = icon(Info);
export const ClockIcon = icon(Clock);
export const HouseIcon = icon(House);
export const StoreIcon = icon(Store);
export const BankIcon = icon(Landmark);
export const StarIcon = icon(Star);
export const PlayIcon = icon(Play);
export const SoundOnIcon = icon(Volume2);
export const SoundOffIcon = icon(VolumeX);
// Orthopedische ondersteuning: staand figuur (houding), gekozen door de eigenaar. Lucide heeft geen icoon voor nek of wervelkolom.
export const SupportIcon = icon(PersonStanding);
// Verkoelende CryoTex tijk: thermometer met sneeuwvlok, gekozen door de eigenaar.
export const SnowflakeIcon = icon(ThermometerSnowflake);
/** Het gangbare WhatsApp beeldmerk (tekstballon met hoorn). Kleur via className; WHATSAPP_GREEN is het merkgroen. */
export const WhatsAppIcon = ({ className = "h-5 w-5" }: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
  </svg>
);
export const WHATSAPP_GREEN = "text-[#25d366]";

/** Merklogo's van de sociale kanalen (Simple Icons 13.0.0), net als WhatsApp een uitzondering op Lucide. */
export const FacebookIcon = ({ className = "h-5 w-5" }: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" />
  </svg>
);
export const InstagramIcon = ({ className = "h-5 w-5" }: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077" />
  </svg>
);
export const TikTokIcon = ({ className = "h-5 w-5" }: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
  </svg>
);

// Kop van de site: menu, account en terug.
/** Drie lijnen van 18 breed met 6 ertussen, zoals getekend; het menuteken van Lucide is hoger. */
export const MenuIcon = ({ className = "h-6 w-6", strokeWidth = 1.8 }: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M3.9 6h16.2M3.9 12h16.2M3.9 18h16.2" />
  </svg>
);
export const UserIcon = icon(LUser);
export const ChevronRightIcon = icon(LChevronRight);
export const ChevronLeftIcon = icon(LChevronLeft);
export const GiftIcon = icon(LGift);
export const ShieldIcon = icon(LShield);
export const CardIcon = icon(LCard);

export const SearchIcon = icon(LSearch);

export const BerichtIcon = icon(MessageCircle);
export const FoutIcon = icon(CircleAlert);

/** Het winkelmandje (shopping-basket uit Lucide), met losse hengsels: die klappen open in het hupje (globals.css). */
export const MandjeIcon = ({ className = "h-6 w-6", strokeWidth = 1.8 }: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`mandje-teken shrink-0 ${className}`}>
    <path d="m15 11-1 9M2 11h20m-18.5 0 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4M4.5 15.5h15M9 11l1 9" />
    <path className="mandje-links" d="m5 11 4-7" />
    <path className="mandje-rechts" d="m19 11-4-7" />
  </svg>
);

/** De gele ster van het cijfer. */
export const SterIcon = ({ className = "h-4 w-4" }: P) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 text-action ${className}`}>
    <path fill="currentColor" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />
  </svg>
);

/**
 * TIJDELIJK teken voor de WhatsApp knop: een tekstballon met een hoorn, zelf getekend. Het officiele witte teken komt
 * hier zodra de eigenaar het downloaden goedkeurt. Vervang alleen dit onderdeel; de knop hoeft niet te veranderen.
 */
export const WhatsAppTijdelijkIcon = ({ className = "h-5 w-5" }: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    <path d="M9 8.5c-.6.9-.3 2.3 1.4 4.1s3.2 2.1 4.1 1.5" strokeWidth={2.25} />
  </svg>
);

/** Google in zijn vier eigen kleuren, voor de bron van een recensie. */
export const GoogleIcon = ({ className = "h-4 w-4" }: P) => (
  <svg viewBox="10 10 20 20" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path fill="#4285F4" d="M29.6 20.2273C29.6 19.5182 29.5364 18.8364 29.4182 18.1818H20V22.05H25.3818C25.15 23.3 24.4455 24.3591 23.3864 25.0682V27.5773H26.6182C28.5091 25.8364 29.6 23.2727 29.6 20.2273Z" />
    <path fill="#34A853" d="M20 30C22.7 30 24.9636 29.1045 26.6181 27.5773L23.3863 25.0682C22.4909 25.6682 21.3454 26.0227 20 26.0227C17.3954 26.0227 15.1909 24.2636 14.4045 21.9H11.0636V24.4909C12.7091 27.7591 16.0909 30 20 30Z" />
    <path fill="#FBBC04" d="M14.4045 21.9C14.2045 21.3 14.0909 20.6591 14.0909 20C14.0909 19.3409 14.2045 18.7 14.4045 18.1V15.5091H11.0636C10.3864 16.8591 10 18.3864 10 20C10 21.6136 10.3864 23.1409 11.0636 24.4909L14.4045 21.9Z" />
    <path fill="#E94235" d="M20 13.9773C21.4681 13.9773 22.7863 14.4818 23.8227 15.4727L26.6909 12.6045C24.9591 10.9909 22.6954 10 20 10C16.0909 10 12.7091 12.2409 11.0636 15.5091L14.4045 18.1C15.1909 15.7364 17.3954 13.9773 20 13.9773Z" />
  </svg>
);
export const WebsiteIcon = icon(Globe);
