"use client";

import React from "react";
import Link from "next/link";
import { useFavorites } from "@/shared/hooks/useFavorites";
import { useCurrency } from "@/shared/providers/CurrencyProvider";
import {
  favoriteHref,
  favoriteImage,
  favoriteName,
  favoriteSubline,
} from "@/features/wishlist/helpers/favoriteCard";

export default function WishlistsClient() {
  const { format } = useCurrency();
  const { favorites, isLoading, toggleFavorite } = useFavorites();

  return (
    <div className="bg-canvas text-white min-h-screen font-body antialiased">
      {/* Content clears the fixed shared header (56px / 104px). */}
      <main className="pt-24 sm:pt-36 pb-20 px-4">
        <div className="mx-auto max-w-7xl">
          <h1 className="font-landing-display text-5xl leading-[0.9] text-white sm:text-6xl lg:text-7xl mb-3">
            Wishlists
          </h1>
          <p className="text-sm text-zinc-400 mb-10">
            Venues, events and Foxers you added with the heart.
          </p>
          {isLoading ? (
            <p className="text-zinc-500 text-sm">Loading…</p>
          ) : favorites.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-24 border border-dashed border-zinc-800 rounded-[2rem]">
              <span className="material-symbols-outlined text-4xl text-zinc-700 mb-3">
                favorite_border
              </span>
              <p className="font-bold text-white mb-1">
                Your wishlist is empty
              </p>
              <p className="text-sm text-zinc-500">
                Tap the heart on a venue, event or Foxer to add it to your
                wishlist.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {favorites.map((favorite) => {
                const name = favoriteName(favorite);
                const href = favoriteHref(favorite);
                const image = favoriteImage(favorite);

                return (
                  <Link
                    key={favorite.id}
                    href={href}
                    className="group block rounded-2xl overflow-hidden border border-listing-edge bg-listing shadow-sm hover:bg-listing-hover hover:border-listing-edge-hover transition-colors"
                  >
                    {/* Thumbnail */}
                    <div
                      className={`relative h-28 ${image ? "bg-cover bg-center" : "stripe"}`}
                      style={
                        image ? { backgroundImage: `url(${image})` } : undefined
                      }
                    >
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleFavorite(favorite.targetId, {
                            type: favorite.type,
                          });
                        }}
                        aria-label={`Remove ${name} from wishlist`}
                        className="absolute top-2 right-2 leading-none"
                      >
                        <span
                          className="material-symbols-outlined text-pink-500 text-[22px]"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          favorite
                        </span>
                      </button>
                    </div>

                    {/* Content */}
                    <div className="p-3">
                      <p className="text-xs font-bold text-white truncate">
                        {name}
                      </p>
                      <p className="text-[11px] font-bold text-accent mt-1">
                        {favoriteSubline(favorite, format)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
