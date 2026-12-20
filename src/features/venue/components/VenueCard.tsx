"use client";

import Link from "next/link";
import Image from "next/image";
import { MapPin, Users, Heart } from "lucide-react";
import { toast } from "sonner";
import { Venue } from "@/features/venue/hooks/useVenuesByCategory";
import { useFavorites } from "@/shared/hooks/useFavorites";
import { assetUrl } from "@/shared/lib/assets";
import { rateUnit } from "@/shared/lib/rateUnit";

interface VenueCardProps {
  venue: Omit<
    Venue,
    "images" | "category" | "host" | "pricing" | "venueType"
  > & {
    images: Array<Venue["images"][number] | string | { url: string }>;
    category: Venue["category"] | string;
    mayor?: { name: string };
    price?: string | number;
    currency?: string;
  } & Partial<Pick<Venue, "host" | "pricing" | "venueType">>;
}

export function VenueCard({ venue }: VenueCardProps) {
  const image =
    venue.images.find(
      (img) => typeof img !== "string" && "isPrimary" in img && img.isPrimary,
    ) ?? venue.images[0];
  const imageUrl =
    (typeof image === "string"
      ? image
      : image && "url" in image
        ? image.url
        : image?.imageUrl
    )?.trim() || assetUrl("herobackground.jpg");
  const pricePerDay = Number(
    venue.pricing?.[0]?.pricePerDay ?? venue.price ?? 0,
  );
  const currency = venue.pricing?.[0]?.currency || venue.currency || "PHP";
  const host = venue.host?.name || venue.mayor?.name || "Venue Owner";
  const category =
    typeof venue.category === "string" ? venue.category : venue.category?.name;
  const { isFavorited, toggleFavorite } = useFavorites();
  const saved = isFavorited(venue.id);

  return (
    <Link
      href={`/venues/${venue.id}`}
      className="group block bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 hover:border-pink-100"
    >
      <div className="relative h-56 bg-gray-100 overflow-hidden">
        <Image
          src={imageUrl}
          alt={venue.name}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            // Say where it went once the API confirms (app#603). Saved state
            // flips optimistically, so read it before the click.
            const message = saved
              ? "Removed from wishlist"
              : "Saved to wishlist";
            toggleFavorite(venue.id, {
              onSuccess: () => toast.success(message),
            });
          }}
          className={`absolute top-3 left-3 h-9 w-9 rounded-full flex items-center justify-center shadow-md transition-all duration-200 ${saved ? "bg-red-500 text-white scale-110" : "bg-black/40 text-white hover:bg-black/60 hover:scale-105"}`}
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart
            className={`w-4 h-4 transition-all ${saved ? "fill-current" : ""}`}
          />
        </button>
        {venue.status === "active" && venue.isPublished && (
          <div className="absolute top-3 right-3 bg-green-500 text-white text-xs font-semibold px-3 py-1 rounded-full shadow-md">
            Available
          </div>
        )}
      </div>

      <div className="p-5">
        <div className="flex items-center gap-2 mb-2">
          {venue.category && (
            <span className="text-xs font-medium text-pink-600 bg-pink-50 px-2 py-1 rounded-md">
              {category?.replace(/_/g, " ")}
            </span>
          )}
          <span className="text-xs text-gray-500 capitalize">
            {venue.venueType?.replace(/_/g, " ")}
          </span>
        </div>

        <h3 className="font-bold text-gray-900 text-lg mb-2 line-clamp-1 group-hover:text-pink-600 transition-colors">
          {venue.name}
        </h3>

        <p className="text-sm text-gray-500 mb-3 line-clamp-2">
          {venue.description}
        </p>

        <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
          <div className="flex items-center gap-1">
            <MapPin className="w-4 h-4 text-gray-400" />
            <span className="truncate">
              {venue.city}, {venue.state}
            </span>
          </div>
          {venue.capacity && (
            <div className="flex items-center gap-1">
              <Users className="w-4 h-4 text-gray-400" />
              <span>{venue.capacity}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
              {host.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-xs text-gray-500">Listed by</p>
              <p className="text-sm font-medium text-gray-900">{host}</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-gray-500">From</p>
            <p className="text-lg font-bold text-pink-600">
              {currency} {pricePerDay.toLocaleString()}
              <span className="text-xs font-normal text-gray-500">
                /{rateUnit(venue.billingRate)}
              </span>
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}
