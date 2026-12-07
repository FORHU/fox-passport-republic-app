export * from "@/shared/api/event-templates";

import api from "@/shared/lib/axios";
import type {
  EventTemplate,
  TemplateLineAnswer,
} from "@/shared/api/event-templates";

export interface TemplateResource {
  id: string;
  name: string;
  category: string;
  price: number;
  billingRate: string;
  images: { url: string }[];
  ownerId: string;
  lat?: number | null;
  lng?: number | null;
  description?: string | null;
}

export interface EventTemplateDetail extends EventTemplate {
  status?: string;
  cancellationPolicyId?: string | null;
  lat?: number | null;
  lng?: number | null;
  date?: string | null;
  /** Set by the admin when it was not approved. */
  rejectionReason?: string | null;
  templateVenues?: ({
    venue: TemplateResource & { mayorId?: string };
  } & TemplateLineAnswer)[];
  templateAssets?: ({ asset: TemplateResource } & TemplateLineAnswer)[];
  templateServices?: ({ service: TemplateResource } & TemplateLineAnswer)[];
}

export async function fetchEventTemplateById(
  id: string,
): Promise<EventTemplateDetail> {
  const res = await api.get(`/event-templates/${id}`);
  return res.data?.template ?? res.data?.data ?? res.data;
}
