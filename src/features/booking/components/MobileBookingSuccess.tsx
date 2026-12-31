"use client";

import React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCheckoutStore } from "@/features/booking/store/useCheckoutStore";
import { LOGO_SRC } from "@/shared/lib/assets";
import { shortBookingReference } from "@/features/booking/lib/reference";

type Props = {
  onClose?: () => void;
};

/** Phone version of the checkout success page — the same booking the
 * desktop CheckoutSuccessClient shows, from the checkout store. */
export default function MobileBookingSuccess({ onClose }: Props) {
  const router = useRouter();
  const handleClose = onClose ?? (() => router.back());
  const { venueName, checkInDate, draftBookingId } = useCheckoutStore();

  const eventName = venueName || "your booking";
  const eventDate = checkInDate
    ? new Date(checkInDate + "T00:00:00").toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;
  const ticketCode = draftBookingId
    ? shortBookingReference(draftBookingId)
    : null;
  const bookingHref = draftBookingId
    ? `/booking/${draftBookingId}`
    : "/booking";

  return (
    <div
      className="flex flex-col items-center justify-center min-h-screen px-7 text-center max-w-md mx-auto relative"
      style={{ background: "var(--canvas)" }}
    >
      {/* Radial glow */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 40%, rgba(196,232,90,0.12), transparent 60%)",
          pointerEvents: "none",
        }}
      />

      {/* Transparent nav bar */}
      <div
        style={{
          position: "absolute",
          top: 62,
          left: 0,
          right: 0,
          height: 64,
          display: "flex",
          alignItems: "center",
          padding: "0 16px",
          gap: 10,
          zIndex: 5,
        }}
      >
        <Image
          src={LOGO_SRC}
          alt="FoxPassport"
          width={22}
          height={22}
          style={{ objectFit: "contain" }}
        />
        <p
          style={{
            flex: 1,
            fontSize: 14,
            fontWeight: 700,
            fontFamily: 'var(--font-display,"Space Grotesk",sans-serif)',
            margin: 0,
          }}
        >
          Booking Confirmed
        </p>
        <button
          onClick={handleClose}
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            background:
              "color-mix(in srgb, var(--color-white) 8%, transparent)",
            border:
              "1px solid color-mix(in srgb, var(--color-white) 12%, transparent)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
            close
          </span>
        </button>
      </div>

      <div className="relative z-10 flex flex-col items-center w-full">
        {/* Check circle */}
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: "50%",
            background: "rgba(196,232,90,0.12)",
            border: "2px solid #C4E85A",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
          }}
        >
          <span
            className="material-symbols-outlined"
            style={{
              fontSize: 40,
              color: "var(--accent-text)",
              fontVariationSettings: "'wght' 300",
            }}
          >
            check
          </span>
        </div>

        {/* Title */}
        <h1
          className="font-display font-bold text-white mb-3"
          style={{ fontSize: 26 }}
        >
          You&apos;re all set!
        </h1>

        {/* Description */}
        <p
          style={{
            fontSize: 14,
            color: "color-mix(in srgb, var(--color-white) 50%, transparent)",
            lineHeight: "1.6",
            marginBottom: 28,
            maxWidth: 280,
          }}
        >
          Your booking for{" "}
          <span
            style={{
              color: "color-mix(in srgb, var(--color-white) 80%, transparent)",
              fontWeight: 600,
            }}
          >
            {eventName}
          </span>
          {eventDate && (
            <>
              {" "}
              on{" "}
              <span
                style={{
                  color:
                    "color-mix(in srgb, var(--color-white) 80%, transparent)",
                  fontWeight: 600,
                }}
              >
                {eventDate}
              </span>
            </>
          )}{" "}
          is confirmed. We&apos;ve emailed you the receipt.
        </p>

        {/* Confirmation row — only once there is a real booking id */}
        {ticketCode && (
          <div
            className="w-full flex justify-between items-center"
            style={{
              background:
                "color-mix(in srgb, var(--color-white) 4%, transparent)",
              border:
                "1px solid color-mix(in srgb, var(--color-white) 7%, transparent)",
              borderRadius: 18,
              padding: "14px 18px",
              marginBottom: 28,
            }}
          >
            <span
              style={{
                fontSize: 12,
                color:
                  "color-mix(in srgb, var(--color-white) 40%, transparent)",
                fontWeight: 500,
              }}
            >
              Confirmation
            </span>
            <span
              style={{
                fontSize: 13,
                color: "var(--color-white)",
                fontFamily: "monospace",
                fontWeight: 700,
                letterSpacing: "0.05em",
              }}
            >
              {ticketCode}
            </span>
          </div>
        )}

        {/* CTA */}
        <button
          type="button"
          onClick={() => router.push(bookingHref)}
          className="w-full font-bold"
          style={{
            background: "#C4E85A",
            color: "#000",
            fontSize: 14,
            borderRadius: 16,
            padding: "14px 0",
            border: "none",
            cursor: "pointer",
          }}
        >
          View Booking
        </button>
      </div>
    </div>
  );
}
