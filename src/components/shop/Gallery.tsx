"use client";
// Productgalerij. Mobiel: swipebare foto's met stippen eronder. Desktop: één grote foto met twee foto's eronder.
// Een tik op een foto opent de foto's op volledig scherm. Kiest de klant een variant met een eigen foto (bijvoorbeeld
// de kleur van de dekbedset), dan wordt die de hoofdfoto (event "variant-image" uit ProductPurchase).
import Image from "next/image";
import { Fragment, useEffect, useRef, useState } from "react";
import type { ProductVideo } from "@/config/extras";
import type { ProductImage } from "@/lib/catalog/types";
import { CloseIcon } from "../Icons";

export const VARIANT_IMAGE_EVENT = "variant-image";

/**
 * Eigen video in de galerij: tweede kaart op een telefoon, het rechter vak onder de hoofdfoto op desktop. Tot hij in
 * beeld komt staat er alleen de foto (preload none), zodat de pagina er niet trager van wordt. Speelt zonder geluid
 * en in een lus zodra hij goed in beeld is; bij "minder beweging" of databesparing blijft het een foto met bediening.
 */
function VideoTile({ video }: { video: ProductVideo }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [manual, setManual] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.controls = true;
      return;
    }
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? void el.play().catch(() => setManual(true)) : el.pause()), { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} src={video.src} poster={video.poster.src} title={video.title} preload="none" muted loop playsInline controls={manual} className="h-full w-full object-cover" />;
}

export function Gallery({ images: initial, title, video }: { images: ProductImage[]; title: string; video?: ProductVideo }) {
  const [images, setImages] = useState(initial);
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onVariant = (e: Event) => {
      const src = (e as CustomEvent<string | null>).detail;
      if (!src) return;
      setImages((list) => [list.find((i) => i.src === src) ?? { src, alt: title }, ...list.filter((i) => i.src !== src)]);
      track.current?.scrollTo({ left: 0, behavior: "smooth" });
    };
    window.addEventListener(VARIANT_IMAGE_EVENT, onVariant);
    return () => window.removeEventListener(VARIANT_IMAGE_EVENT, onVariant);
  }, [title]);

  useEffect(() => {
    if (zoom === null) return;
    dialog.current?.showModal();
    const slide = dialog.current?.querySelectorAll("[data-slide]")[zoom] as HTMLElement | undefined;
    slide?.scrollIntoView({ inline: "start", block: "nearest" });
  }, [zoom]);

  const alt = (i: number) => images[i].alt || `${title}, foto ${i + 1}`;
  const many = images.length > 1 || Boolean(video);
  // Op desktop staan er drie vakken: de hoofdfoto en twee eronder. Met een video is het rechter vak voor de video.
  const shownLg = video ? 2 : 3;
  const extra = images.length - shownLg;

  return (
    <div>
      <div
        ref={track}
        role="group"
        aria-label="Productfoto's"
        onScroll={(e) => {
          const first = e.currentTarget.firstElementChild as HTMLElement | null;
          if (first) setActive(Math.min(images.length - (video ? 0 : 1), Math.round(e.currentTarget.scrollLeft / (first.offsetWidth + 8))));
        }}
        className="scrollbar-none flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto px-4 sm:scroll-px-6 sm:px-6 lg:grid lg:grid-cols-2 lg:gap-3 lg:overflow-visible lg:p-0"
      >
        {images.map((img, i) => (
          <Fragment key={img.src}>
          <div
            className={`relative aspect-square shrink-0 snap-start overflow-hidden rounded-2xl bg-sand ${many ? "w-[calc(100%-1.5rem)]" : "w-full"} lg:w-auto ${
              i === 0 ? "lg:col-span-2 lg:aspect-[5/4]" : i < shownLg ? "" : "lg:hidden"
            }`}
          >
            <button type="button" onClick={() => setZoom(i)} aria-label={`Vergroot foto ${i + 1} van ${images.length}`} className="block h-full w-full cursor-zoom-in">
              <Image
                src={img.src}
                alt={alt(i)}
                fill
                priority={i === 0}
                sizes={i === 0 ? "(min-width: 1280px) 680px, (min-width: 1024px) 55vw, 100vw" : "(min-width: 1024px) 340px, 100vw"}
                className="object-cover"
              />
            </button>
            {i === shownLg - 1 && extra > 0 && (
              <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 hidden rounded-full border border-line bg-paper px-3.5 py-1.5 font-bold lg:block">
                + {extra} foto&apos;s
              </span>
            )}
          </div>
          {i === 0 && video && (
            <div className={`relative aspect-square w-[calc(100%-1.5rem)] shrink-0 snap-start overflow-hidden rounded-2xl bg-sand lg:order-last lg:w-auto`}>
              <VideoTile video={video} />
            </div>
          )}
          </Fragment>
        ))}
      </div>
      {many && (
        <div aria-hidden="true" className="mt-3 flex items-center justify-center gap-2 lg:hidden">
          {[...images.map((img) => img.src), ...(video ? ["video"] : [])].map((key, i) => (
            <span key={key} className={`h-2 rounded-full transition-[width,background-color] duration-200 ${i === active ? "w-5 bg-ink" : "w-2 bg-ink/20"}`} />
          ))}
        </div>
      )}
      {zoom !== null && (
        <dialog ref={dialog} className="popup" aria-label={`Foto's van ${title}`} onClose={() => setZoom(null)}>
          <div className="flex shrink-0 justify-end p-3">
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Foto's sluiten" className="grid h-12 w-12 place-items-center rounded-full border border-edge hover:border-ink">
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>
          <div className="scrollbar-none flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto">
            {images.map((img, i) => (
              <div key={img.src} data-slide className="relative h-full min-h-[60vh] w-full shrink-0 snap-start">
                <Image src={img.src} alt={alt(i)} fill sizes="100vw" className="object-contain" />
              </div>
            ))}
          </div>
          <p className="shrink-0 p-4 text-center text-muted">Veeg opzij voor de volgende foto</p>
        </dialog>
      )}
    </div>
  );
}
