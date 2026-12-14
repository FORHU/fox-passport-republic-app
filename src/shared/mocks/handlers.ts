import { http, HttpResponse } from "msw";

const BASE = "http://localhost:6002/api/v1";

const MOCK_BOOKING = {
  id: "booking_123",
  status: "confirmed",
  totalAmount: 15000,
  guestCount: 10,
  startAt: new Date(Date.now() + 86400000 * 7).toISOString(),
  endAt: new Date(Date.now() + 86400000 * 8).toISOString(),
  event: { name: "Corporate Team Building" },
  payments: [
    {
      id: "pay_1",
      amount: 15000,
      status: "succeeded",
      method: "stripe",
      createdAt: new Date().toISOString(),
    },
  ],
};

function buildTemplate(templateId: string) {
  const isFull =
    templateId === "full-event" || templateId === "on-waitlist-event";
  const base = {
    id: templateId,
    name: "Corporate Team Building",
    description:
      "A full-day team building experience with professional facilitators.",
    category: "corporate",
    isPublic: true,
    targetCity: "Manila",
    targetState: "Metro Manila",
    targetCountry: "Philippines",
    createdAt: new Date().toISOString(),
    images: [
      {
        id: "img_1",
        url: "https://images.unsplash.com/photo-1511578314322-379afb476865?w=800",
        name: "Event",
      },
    ],
    templateVenues: [{ venue: { city: "Manila", price: 5000 } }],
    owner: { id: "host_1", name: "Event Host" },
    templateAssets: [],
    templateServices: [
      {
        id: "ts_1",
        isOptional: false,
        agreedPrice: 5000,
        service: {
          id: "svc_1",
          name: "Professional Photography",
          description: "Full-day event photography coverage",
        },
      },
    ],
    estimatedTotal: 25000,
  };
  if (isFull) {
    return { ...base, maxAttendees: 20, currentAttendees: 20 };
  }
  return { ...base };
}

const waitlistDb: Record<
  string,
  { id: string; templateId: string; userId: string; position: number }
> = {
  wl_123: {
    id: "wl_123",
    templateId: "on-waitlist-event",
    userId: "user_123",
    position: 3,
  },
};

export const handlers = [
  http.get(`${BASE}/bookings/:id`, ({ params }) => {
    if (params.id === "notfound")
      return HttpResponse.json({ data: null }, { status: 404 });
    return HttpResponse.json({ data: MOCK_BOOKING });
  }),

  http.post(`${BASE}/bookings/:id/cancel/check`, () => {
    return HttpResponse.json({
      data: {
        eligible: true,
        refundPercent: 50,
        totalPaid: 15000,
        estimatedRefund: 7500,
        message:
          "Standard cancellation policy: 50% refund if cancelled more than 7 days before event start.",
        hoursUntilStart: 168,
      },
    });
  }),

  http.post(`${BASE}/bookings/:id/cancel`, () => {
    return HttpResponse.json({
      data: {
        booking: { ...MOCK_BOOKING, status: "cancelled" },
        refunds: [
          {
            id: "ref_1",
            amount: 7500,
            status: "succeeded",
            method: "stripe",
            adminNotes: "Standard Refund Policy (50% within 7+ days)",
          },
        ],
      },
    });
  }),

  // ── Event Template (for capacity check) ─────────────────────────────────
  http.get(`${BASE}/event-templates/browse/:templateId`, ({ params }) => {
    return HttpResponse.json({
      data: buildTemplate(params.templateId as string),
    });
  }),

  // ── Event Templates list (search page) ────────────────────────────────
  http.get(`${BASE}/event-templates/browse`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") || "1");
    const limit = Number(url.searchParams.get("limit") || "6");
    const category = url.searchParams.get("category") || "";
    const city = url.searchParams.get("city") || "";
    const q = url.searchParams.get("q") || "";

    const all = [
      buildTemplate("tpl_1"),
      buildTemplate("tpl_2"),
      buildTemplate("tpl_3"),
      buildTemplate("tpl_4"),
      buildTemplate("tpl_5"),
      buildTemplate("tpl_6"),
      {
        ...buildTemplate("tpl_7"),
        name: "Beach Birthday Bash",
        category: "birthday",
        targetCity: "Batangas",
      },
      {
        ...buildTemplate("tpl_8"),
        name: "Wedding Garden Ceremony",
        category: "wedding",
        targetCity: "Tagaytay",
      },
      {
        ...buildTemplate("tpl_9"),
        name: "Social Mixer Night",
        category: "social",
        targetCity: "Makati",
      },
    ];

    let filtered = all;
    if (category) filtered = filtered.filter((t) => t.category === category);
    if (city)
      filtered = filtered.filter((t) =>
        t.targetCity?.toLowerCase().includes(city.toLowerCase()),
      );
    if (q)
      filtered = filtered.filter(
        (t) =>
          t.name?.toLowerCase().includes(q.toLowerCase()) ||
          t.description?.toLowerCase().includes(q.toLowerCase()),
      );

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return HttpResponse.json({
      success: true,
      data: items,
      pagination: { page, limit, total, totalPages },
    });
  }),

  // ── Waitlist ────────────────────────────────────────────────────────────
  http.get(`${BASE}/waitlist`, ({ request }) => {
    const url = new URL(request.url);
    const templateId = url.searchParams.get("templateId") ?? "";
    const entry = Object.values(waitlistDb).find(
      (row) => row.templateId === templateId,
    );
    return HttpResponse.json({
      success: true,
      data: {
        isOnWaitlist: !!entry,
        position: entry?.position ?? null,
        entryId: entry?.id ?? null,
        totalWaiting: 5,
      },
    });
  }),

  http.post(`${BASE}/waitlist`, async ({ request }) => {
    const body = (await request.json()) as { templateId: string };
    const entryId = "wl_" + Date.now();
    waitlistDb[entryId] = {
      id: entryId,
      templateId: body.templateId,
      userId: "user_123",
      position: 6,
    };
    return HttpResponse.json({
      success: true,
      data: {
        entry: waitlistDb[entryId],
        position: 6,
        totalWaiting: 6,
      },
    });
  }),

  http.delete(`${BASE}/waitlist/:id`, ({ params }) => {
    delete waitlistDb[params.id as string];
    return HttpResponse.json({
      success: true,
      message: "Removed from waitlist",
    });
  }),
];
