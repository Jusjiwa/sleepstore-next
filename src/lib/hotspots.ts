// "Kijk binnenin": een foto met genummerde punten (hotspots) en per punt een uitklapper met uitleg.
// Gedeeld contract tussen het onderdeel, de inhoudsbestanden in src/config/hotspots en de dev-tool.
import { z } from "zod";

export const hotspotItemSchema = z.object({
  /** Vaste sleutel van het punt (kleine letters, cijfers en streepjes). */
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  title: z.string().trim().min(1).max(60),
  text: z.string().trim().min(1).max(400),
  /** Plaats op de foto in procenten: 0 = links of boven, 100 = rechts of onder. */
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

export const hotspotSetSchema = z.object({
  title: z.string().trim().min(1).max(80),
  intro: z.string().trim().max(240),
  items: z
    .array(hotspotItemSchema)
    .min(1)
    .max(8)
    .refine((items) => new Set(items.map((i) => i.id)).size === items.length, "Elk punt heeft een eigen id nodig."),
});

export type HotspotItem = z.infer<typeof hotspotItemSchema>;
export type HotspotSet = z.infer<typeof hotspotSetSchema>;
