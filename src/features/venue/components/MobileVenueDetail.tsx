"use client";

import React from "react";
import Image from "next/image";
import { Money } from "@/shared/components/ui/Money";
import { LOGO_SRC } from "@/shared/lib/assets";
import { BackButton } from "@/shared/components/ui/BackButton";
import { useFavorites } from "@/shared/hooks/useFavorites";
import { toast } from "sonner";
import { rateUnit } from "@/shared/lib/rateUnit";

interface MobileVenueDetailProps {
  venue?: any;
}

const AMENITIES = [
  { icon: "wifi_calling_3", label: "WiFi" },
  { icon: "volume_up", label: "Sound" },
  { icon: "local_parking", label: "Parking" },
];

export default function MobileVenueDetail({ venue }: MobileVenueDetailProps) {
  // This heart used to have no click handler at all.
  const { isFavorited, toggleFavorite } = useFavorites();
  const saved = venue?.id ? isFavorited(venue.id, "venue") : false;
  // Say where it went once the API confirms (app#603). Saved state flips
  // optimistically, so read it before the click.
  const handleSave = () => {
    if (!venue?.id) return;
    const message = saved ? "Removed from wishlist" : "Saved to wishlist";
    toggleFavorite(venue.id, { onSuccess: () => toast.success(message) });
  };

  const name: string = venue?.name ?? "Skyline Rooftop Loft";
  const rating: string | null = venue?.rating ? String(venue.rating) : null;
  const city: string = venue?.city ?? "Baguio City";
  const capacity: number = venue?.capacity ?? 120;
  const price: number = venue?.pricePerNight ?? venue?.price ?? 18000;

  return (
    <div
      style={{
        background: "var(--canvas)",
        minHeight: "100vh",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Hero image / stripe */}
      <div style={{ height: 320, position: "relative", overflow: "hidden" }}>
        {venue?.images?.[0]?.url ? (
          <img
            src={venue.images[0].url}
            alt={name}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div
            className="stripe"
            style={{ width: "100%", height: "100%", background: "var(--surface)" }}
          />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to bottom, transparent 50%, var(--canvas) 100%)",
          }}
        />

        {/* Photo indicator dots */}
        <div
          style={{
            position: "absolute",
            bottom: 16,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            gap: 5,
          }}
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                width: i === 0 ? 16 : 5,
                height: 5,
                borderRadius: 99,
                background: i === 0 ? "#fff" : "rgba(255,255,255,0.3)",
              }}
            />
          ))}
        </div>
      </div>

      {/* Nav bar — overlaid on hero */}
      <div
        style={{
          position: "absolute",
          top: 62,
          left: 0,
          right: 0,
          height: 64,
          zIndex: 5,
          background: "color-mix(in srgb, var(--canvas) 90%, transparent)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderBottom: "1px solid color-mix(in srgb, var(--color-white) 8%, transparent)",
          display: "flex",
          alignItems: "center",
          padding: "0 16px",
          gap: 10,
        }}
      >
        <Image
          src={LOGO_SRC}
          alt="FoxPassport"
          width={22}
          height={22}
          style={{ objectFit: "contain" }}
        />
        <BackButton fallback="/venues/map" />
        <p
          style={{
            flex: 1,
            fontSize: 14,
            fontWeight: 700,
            fontFamily: 'var(--font-display,"Space Grotesk",sans-serif)',
            margin: 0,
          }}
        >
          Venue
        </p>
        <button
          type="button"
          onClick={handleSave}
          disabled={!venue?.id}
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={saved}
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            background: "color-mix(in srgb, var(--color-white) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--color-white) 12%, transparent)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{
              fontSize: 16,
              color: saved ? "var(--color-accent)" : undefined,
              fontVariationSettings: saved ? "'FILL' 1" : undefined,
            }}
          >
            {saved ? "favorite" : "favorite_border"}
          </span>
        </button>
      </div>

      {/* Pull-up bottom sheet — starts at 352 to give hero breathing room */}
      <div
        style={{
          position: "absolute",
          top: 352,
          bottom: 0,
          left: 0,
          right: 0,
          background: "var(--canvas)",
          borderRadius: "28px 28px 0 0",
          overflowY: "auto",
          paddingBottom: 112,
        }}
      >
        {/* Drag handle */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            paddingTop: 12,
            marginBottom: 16,
          }}
        >
          <div
            style={{
              width: 36,
              height: 4,
              borderRadius: 99,
              background: "color-mix(in srgb, var(--color-white) 20%, transparent)",
            }}
          />
        </div>

        <div style={{ padding: "0 20px" }}>
          <span
            style={{
              display: "inline-block",
              background: "rgba(196,232,90,0.12)",
              color: "var(--accent-text)",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              borderRadius: 999,
              padding: "4px 10px",
              marginBottom: 10,
            }}
          >
            Venue
          </span>

          <h1
            className="font-display"
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: "var(--color-white)",
              marginBottom: 6,
              lineHeight: 1.2,
            }}
          >
            {name}
          </h1>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              color: "color-mix(in srgb, var(--color-white) 45%, transparent)",
              fontSize: 12,
              marginBottom: 16,
            }}
          >
            {rating && (
              <span
                className="material-symbols-outlined gold-foil"
                style={{ fontSize: 14 }}
              >
                star
              </span>
            )}
            <span>
              {rating && `${rating} · `}{city} · {capacity} cap.
            </span>
          </div>

          {/* Amenities */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 10,
              marginBottom: 18,
            }}
          >
            {AMENITIES.map((a) => (
              <div
                key={a.label}
                style={{
                  background: "color-mix(in srgb, var(--color-white) 4%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--color-white) 7%, transparent)",
                  borderRadius: 12,
                  padding: 10,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: 17, color: "color-mix(in srgb, var(--color-white) 60%, transparent)" }}
                >
                  {a.icon}
                </span>
                <p
                  style={{
                    fontSize: 9,
                    color: "color-mix(in srgb, var(--color-white) 40%, transparent)",
                    margin: 0,
                    fontWeight: 700,
                  }}
                >
                  {a.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer: price + CTA */}
        <div
          style={{
            borderTop: "1px solid color-mix(in srgb, var(--color-white) 8%, transparent)",
            padding: "16px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <p
              style={{
                fontSize: 10,
                color: "color-mix(in srgb, var(--color-white) 40%, transparent)",
                margin: 0,
                fontWeight: 700,
                textTransform: "uppercase",
              }}
            >
              From
            </p>
            <p
              className="font-display"
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: "var(--accent-text)",
                margin: "2px 0 0",
              }}
            >
              <Money amount={price} />
              /{rateUnit(venue?.billingRate)}
            </p>
          </div>
          <button
            style={{
              background: "#C4E85A",
              color: "#000",
              fontWeight: 800,
              fontSize: 13,
              borderRadius: 999,
              padding: "14px 28px",
              border: "none",
              cursor: "pointer",
              boxShadow: "0 4px 16px rgba(196,232,90,0.35)",
              whiteSpace: "nowrap",
            }}
          >
            Book Now
          </button>
        </div>
      </div>
    </div>
  );
}
