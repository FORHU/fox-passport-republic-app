"use client";

import React from "react";
import { LocationMap } from "@/shared/components/ui/LocationMap";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getReviewsByListing,
  postReviewReply,
  toggleHelpfulVote,
} from "@/shared/api/reviews";
import type {
  Review,
  ReviewReply,
  ReviewSort,
  ReviewSubRatingAverages,
} from "@/shared/types/review";
import ReviewReplyModal from "@/shared/components/ui/ReviewReplyModal";

import { useAuthStore } from "@/shared/auth/useAuthStore";
import { toast } from "sonner";
import { joinPlace } from "@/shared/lib/place";
import { useVenueReviewSummary } from "@/features/venue/hooks/useVenueReviewSummary";

interface VenueCalendarProps {
  checkInDate: number | null;
  checkOutDate: number | null;
  onDateClick: (day: number) => void;
  onClearDates: () => void;
}

export function VenueCalendar({
  checkInDate,
  checkOutDate,
  onDateClick,
  onClearDates,
}: VenueCalendarProps) {
  const today = new Date();
  const [year, setYear] = React.useState(today.getFullYear());
  const [month, setMonth] = React.useState(today.getMonth());

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const monthLabel = new Date(year, month, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else setMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else setMonth((m) => m + 1);
  };

  return (
    <div>
      <h3 className="text-2xl font-display font-bold text-white mb-2">
        Check availability
      </h3>
      <p className="text-text-muted text-sm mb-6">
        Select a date to see if this venue is available for your event
      </p>
      <div className="bg-surface-highlight/30 rounded-2xl p-6 border border-white/5">
        <div className="flex justify-between items-center mb-4">
          <span className="font-bold text-white">{monthLabel}</span>
          <div className="flex gap-2">
            <button
              aria-label="Previous month"
              onClick={prevMonth}
              className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/10 text-white"
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                chevron_left
              </span>
            </button>
            <button
              aria-label="Next month"
              onClick={nextMonth}
              className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/10 text-white"
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                chevron_right
              </span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm text-gray-400 mb-2">
          <span>Su</span>
          <span>Mo</span>
          <span>Tu</span>
          <span>We</span>
          <span>Th</span>
          <span>Fr</span>
          <span>Sa</span>
        </div>
        <div className="grid grid-cols-7 gap-y-2 text-center text-sm font-medium">
          {[...Array(firstDayOfMonth)].map((_, i) => (
            <span key={`prev-${i}`} className="p-2 text-white/20">
              {prevMonthDays - firstDayOfMonth + i + 1}
            </span>
          ))}
          {[...Array(daysInMonth)].map((_, i) => {
            const day = i + 1;
            const isRangeStart = checkInDate === day;
            const isRangeEnd = checkOutDate === day;
            const isInRange =
              checkInDate !== null &&
              checkOutDate !== null &&
              day > checkInDate &&
              day < checkOutDate;
            const isSelected = isRangeStart || isRangeEnd;

            return (
              <div
                key={day}
                className="relative py-1"
                onClick={() => onDateClick(day)}
              >
                {(isInRange || isRangeStart || isRangeEnd) &&
                  checkInDate &&
                  checkOutDate && (
                    <div
                      className={`absolute inset-y-1 bg-accent/20 ${
                        isRangeStart
                          ? "left-1/2 right-0 rounded-l-full"
                          : isRangeEnd
                            ? "left-0 right-1/2 rounded-r-full"
                            : "inset-x-0"
                      }`}
                    />
                  )}
                <span
                  className={`relative z-10 w-9 h-9 mx-auto flex items-center justify-center rounded-full transition-all ${
                    isSelected
                      ? "bg-accent text-black font-bold"
                      : "text-white hover:bg-white/10 cursor-pointer"
                  }`}
                >
                  {day}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex justify-end mt-6">
          <button
            onClick={onClearDates}
            className="text-xs font-bold text-white underline decoration-white/30 hover:decoration-white transition-all"
          >
            Clear dates
          </button>
        </div>
      </div>
    </div>
  );
}

interface VenueReviewsProps {
  venueId: string;
  rating?: number;
  totalReviews?: number;
  hostId?: string;
}

const LOCAL_KEY = "fpr-local-replies";

function getLocalRepliesFor(reviewId: string): ReviewReply[] {
  if (typeof window === "undefined") return [];
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    return all[reviewId] ?? [];
  } catch {
    return [];
  }
}

function persistLocalReply(reviewId: string, reply: ReviewReply): void {
  const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
  all[reviewId] = [...(all[reviewId] ?? []), reply];
  localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
}

function ReviewReplyForm({
  reviewId,
  venueId,
  onClose,
}: {
  reviewId: string;
  venueId: string;
  onClose: () => void;
}) {
  const [text, setText] = React.useState("");
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => postReviewReply(reviewId, text),
    onSuccess: (data) => {
      persistLocalReply(reviewId, data);
      queryClient.setQueryData(
        ["venue-reviews", venueId],
        (
          old:
            | { reviews: Review[]; ratingDistribution: Record<string, string> }
            | undefined,
        ) => {
          if (!old) return old;
          return {
            ...old,
            reviews: old.reviews.map((review) => {
              if (review.id === reviewId) {
                return {
                  ...review,
                  replies: [...(review.replies ?? []), data],
                };
              }
              return review;
            }),
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: ["venue-reviews"] });
      toast.success("Reply posted");
      onClose();
    },
    onError: () => {
      toast.error("Failed to post reply");
    },
  });

  return (
    <div className="mt-4 space-y-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write your reply..."
        rows={3}
        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-accent resize-none"
      />
      <div className="flex gap-2 justify-end">
        <button
          onClick={onClose}
          className="px-4 py-2 text-xs font-bold text-white/70 hover:text-white transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={() => mutation.mutate()}
          disabled={!text.trim() || mutation.isPending}
          className="px-4 py-2 rounded-xl bg-accent text-black text-xs font-bold hover:bg-accent/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {mutation.isPending ? "Posting..." : "Reply"}
        </button>
      </div>
    </div>
  );
}

export function VenueReviews({
  venueId,
  rating: fallbackRating = 0,
  totalReviews: fallbackTotal = 0,
  hostId,
}: VenueReviewsProps) {
  const user = useAuthStore((s) => s.user);
  const currentUserId = user?.id;
  const queryClient = useQueryClient();
  const [sort, setSort] = React.useState<ReviewSort>("most_helpful");
  const [votedIds, setVotedIds] = React.useState<Record<string, boolean>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["venue-reviews", venueId, sort],
    queryFn: () => getReviewsByListing(venueId, sort),
    enabled: !!venueId,
    staleTime: 1000 * 60 * 5,
  });

  const helpfulMutation = useMutation({
    mutationFn: (reviewId: string) => toggleHelpfulVote(reviewId),
    onSuccess: (res, reviewId) => {
      setVotedIds((prev) => ({ ...prev, [reviewId]: res.helpful }));
      queryClient.setQueryData(
        ["venue-reviews", venueId, sort],
        (
          old:
            | {
                reviews: Review[];
                ratingDistribution: Record<string, string>;
                subRatingAverages?: ReviewSubRatingAverages;
              }
            | undefined,
        ) => {
          if (!old) return old;
          return {
            ...old,
            reviews: old.reviews.map((r) =>
              r.id === reviewId ? { ...r, helpfulCount: res.helpfulCount } : r,
            ),
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: ["venue-reviews", venueId] });
      if (res.helpful) {
        toast.success("Marked as helpful!");
      }
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to update helpful vote",
      );
    },
  });

  const serverReviews: Review[] = data?.reviews ?? [];
  const subRatingAverages = data?.subRatingAverages;
  const hasSubRatings =
    subRatingAverages &&
    Object.values(subRatingAverages).some((v) => typeof v === "number");
  const reviews: Review[] = serverReviews.map((r) => {
    const all = [...(r.replies ?? []), ...getLocalRepliesFor(r.id)];
    const seen = new Set<string>();
    return {
      ...r,
      replies: all.filter((reply) => {
        const k = reply.id;
        return seen.has(k) ? false : (seen.add(k), true);
      }),
    };
  });
  const totalReviews = reviews.length;
  const ratingDistribution: Record<number, string> = {};
  if (totalReviews > 0) {
    [5, 4, 3, 2, 1].forEach((star) => {
      const count = reviews.filter((r) => r.rating === star).length;
      ratingDistribution[star] =
        ((count / totalReviews) * 100).toFixed(0) + "%";
    });
  } else {
    [5, 4, 3, 2, 1].forEach((star) => {
      ratingDistribution[star] = "0%";
    });
  }

  // Whether the venue is rated comes from the review count, never from the
  // rating: a real review of 0 is still a rating, while no reviews is "New".
  // The summary ignores the sort, so changing it doesn't blank the header.
  const summary = useVenueReviewSummary(venueId);
  const displayTotal = summary ? summary.count : fallbackTotal;
  const hasReviews = displayTotal > 0;
  const avgRating = summary ? (summary.average ?? 0) : fallbackRating;
  const summaryLoading = !summary && !!venueId;
  const [showAll, setShowAll] = React.useState(false);

  const [replyOpenId, setReplyOpenId] = React.useState<string | null>(null);
  const [replyModalReviewId, setReplyModalReviewId] = React.useState<
    string | null
  >(null);
  const [replyModalReply, setReplyModalReply] =
    React.useState<ReviewReply | null>(null);
  const replyModalReview = replyModalReviewId
    ? (reviews.find((r) => r.id === replyModalReviewId) ?? null)
    : null;
  const visible = showAll ? reviews : reviews.slice(0, 4);

  const ratingBars = [5, 4, 3, 2, 1].map((star) => ({
    stars: star,
    count: ratingDistribution[star] ?? "0%",
  }));

  return (
    <div id="reviews">
      {hasReviews ? (
        <div className="flex items-center gap-2 mb-8">
          <span className="material-symbols-outlined text-4xl text-white fill-current">
            star
          </span>
          <h2 className="text-5xl font-display font-bold text-white">
            {avgRating}
          </h2>
          <div className="flex flex-col justify-center h-full ml-4 pl-4 border-l border-white/10">
            <span className="text-lg font-bold text-white leading-none">
              Guest favorite
            </span>
            <p className="text-sm text-text-muted mt-1">
              {displayTotal} {displayTotal === 1 ? "review" : "reviews"}
            </p>
          </div>
        </div>
      ) : !summaryLoading ? (
        <div className="flex items-center gap-2 mb-8">
          <h2 className="text-5xl font-display font-bold text-white">New</h2>
          <div className="flex flex-col justify-center h-full ml-4 pl-4 border-l border-white/10">
            <p className="text-sm text-text-muted">No reviews yet</p>
          </div>
        </div>
      ) : null}

      {hasReviews && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-4 mb-10">
          {ratingBars.map((row) => (
            <div key={row.stars} className="flex items-center gap-3">
              <span className="text-sm font-bold text-white w-3">
                {row.stars}
              </span>
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full"
                  style={{ width: row.count }}
                />
              </div>
              <span className="text-xs font-medium text-text-muted w-8 text-right">
                {row.count}
              </span>
            </div>
          ))}
        </div>
      )}

      {hasSubRatings && (
        <div
          data-testid="subrating-averages"
          className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
        >
          {[
            { label: "Quality", val: subRatingAverages?.quality },
            { label: "Communication", val: subRatingAverages?.communication },
            { label: "Value", val: subRatingAverages?.value },
            { label: "Punctuality", val: subRatingAverages?.punctuality },
          ].map((item) => (
            <div
              key={item.label}
              className="glass-panel rounded-xl p-4 border border-white/5 flex flex-col justify-between"
            >
              <span className="text-xs text-text-muted font-medium">
                {item.label}
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="material-symbols-outlined text-base text-accent">
                  star
                </span>
                <span className="text-lg font-display font-bold text-white">
                  {typeof item.val === "number" ? item.val.toFixed(1) : "—"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {reviews.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Sort reviews
          </span>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Sort reviews"
          >
            {(
              [
                { id: "most_helpful", label: "Most helpful" },
                { id: "recent", label: "Recent" },
                { id: "highest", label: "Highest" },
                { id: "lowest", label: "Lowest" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSort(opt.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                  sort === opt.id
                    ? "bg-accent text-black border-accent"
                    : "bg-white/5 text-white/70 border-white/10 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid md:grid-cols-2 gap-6">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="glass-panel p-6 rounded-2xl border border-white/5 animate-pulse"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-white/10" />
                <div className="space-y-2">
                  <div className="h-3 w-24 bg-white/10 rounded" />
                  <div className="h-2 w-16 bg-white/5 rounded" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-2 w-full bg-white/5 rounded" />
                <div className="h-2 w-4/5 bg-white/5 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="text-center py-12 text-text-muted text-sm">
          No reviews yet. Be the first to leave one!
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {visible.map((review) => {
            const initials = (review.user?.name ?? "A").charAt(0).toUpperCase();
            const date = new Date(review.createdAt).toLocaleDateString(
              "en-US",
              { year: "numeric", month: "long" },
            );
            const canReply =
              currentUserId &&
              (currentUserId === hostId || currentUserId === review.userId);
            return (
              <div
                key={review.id}
                className="glass-panel p-6 rounded-2xl border border-white/5"
              >
                <div className="flex items-center gap-3 mb-4">
                  {review.user?.imgId ? (
                    <img
                      src={review.user.imgId}
                      className="w-10 h-10 rounded-full object-cover"
                      alt={review.user.name}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold text-sm">
                      {initials}
                    </div>
                  )}
                  <div>
                    <h4 className="font-bold text-white text-sm">
                      {review.user?.name ?? "Anonymous"}
                    </h4>
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <span
                          key={i}
                          className={`material-symbols-outlined text-[12px] ${i < review.rating ? "gold-foil" : "text-white/20"}`}
                        >
                          star
                        </span>
                      ))}
                      <span className="text-xs text-text-muted ml-1">
                        {date}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-gray-300 leading-relaxed">
                  {review.comment}
                </p>

                {/* Individual Sub-Ratings Pills */}
                {(review.quality ||
                  review.communication ||
                  review.value ||
                  review.punctuality) && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {[
                      { label: "Quality", val: review.quality },
                      { label: "Communication", val: review.communication },
                      { label: "Value", val: review.value },
                      { label: "Punctuality", val: review.punctuality },
                    ]
                      .filter((sub) => typeof sub.val === "number")
                      .map((sub) => (
                        <span
                          key={sub.label}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/80"
                        >
                          <span className="text-text-muted">{sub.label}:</span>
                          <span className="font-bold text-accent">
                            {sub.val}/5
                          </span>
                        </span>
                      ))}
                  </div>
                )}

                {/* Replies — show max 2 inline, full list in modal */}
                {review.replies && review.replies.length > 0 && (
                  <div className="mt-4 space-y-3 border-t border-white/5 pt-4">
                    {review.replies.slice(0, 2).map((reply) => {
                      const replyInitials = (reply.user?.name ?? "A")
                        .charAt(0)
                        .toUpperCase();
                      return (
                        <div
                          key={reply.id}
                          className="flex gap-3 pl-4 border-l-2 border-accent/30"
                        >
                          {reply.user?.imgId ? (
                            <img
                              src={reply.user.imgId}
                              className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                              alt={reply.user.name}
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-[10px] shrink-0 mt-0.5">
                              {replyInitials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white">
                                {reply.user?.name ?? "Anonymous"}
                              </span>
                              <span className="text-[10px] text-text-muted">
                                {new Date(reply.createdAt).toLocaleDateString(
                                  "en-US",
                                  { year: "numeric", month: "short" },
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-gray-300 mt-0.5">
                              {reply.text}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Action bar: Helpful vote + Reply + Show More */}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={
                      !currentUserId ||
                      currentUserId === review.userId ||
                      helpfulMutation.isPending
                    }
                    onClick={() => helpfulMutation.mutate(review.id)}
                    aria-label={`Helpful (${review.helpfulCount ?? 0})`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      votedIds[review.id]
                        ? "bg-accent/20 text-accent border-accent/40"
                        : "bg-white/5 text-white/70 border-white/10 hover:text-white"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      thumb_up
                    </span>
                    <span>
                      Helpful
                      {(review.helpfulCount ?? 0) > 0
                        ? ` (${review.helpfulCount})`
                        : ""}
                    </span>
                  </button>

                  {canReply && replyOpenId !== review.id && (
                    <button
                      onClick={() => setReplyOpenId(review.id)}
                      className="text-xs font-bold text-accent hover:text-white transition-colors"
                    >
                      Reply
                    </button>
                  )}

                  <button
                    onClick={() => setReplyModalReviewId(review.id)}
                    className="text-xs text-white/40 hover:text-white transition-colors"
                  >
                    Show More
                  </button>
                </div>

                {/* Reply form */}
                {canReply && replyOpenId === review.id && (
                  <ReviewReplyForm
                    reviewId={review.id}
                    venueId={venueId}
                    onClose={() => setReplyOpenId(null)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {reviews.length > 4 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="mt-8 px-6 py-3 rounded-xl border border-white/10 text-sm font-bold text-white hover:bg-white hover:text-black transition-colors"
        >
          {showAll ? "Show less" : `Show all ${displayTotal} reviews`}
        </button>
      )}

      <ReviewReplyModal
        isOpen={!!replyModalReview}
        onClose={() => setReplyModalReviewId(null)}
        review={replyModalReview}
      />
      <ReviewReplyModal
        isOpen={!!replyModalReply}
        onClose={() => setReplyModalReply(null)}
        reply={replyModalReply}
      />
    </div>
  );
}

interface VenueMapProps {
  location: string;
  province: string;
  lat?: number | null;
  lng?: number | null;
  boundary?: [number, number][] | null;
}

export function VenueMap({
  location,
  province,
  lat,
  lng,
  boundary,
}: VenueMapProps) {
  return (
    <div>
      <h3 className="text-2xl font-display font-bold text-white mb-2">
        Location
      </h3>
      <p className="text-text-muted text-sm mb-6">
        {joinPlace(location, province)}
      </p>
      {lat && lng ? (
        <div className="relative rounded-2xl overflow-hidden border border-white/10">
          <LocationMap
            lat={lat}
            lng={lng}
            boundary={boundary}
            className="h-80 w-full"
          />
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
            <span className="bg-black/80 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/10">
              Exact location provided after booking
            </span>
          </div>
        </div>
      ) : (
        <div className="h-80 w-full rounded-2xl bg-surface-raised relative overflow-hidden flex items-center justify-center border border-white/10 group">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(var(--color-white) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          />
          <div className="absolute inset-0 bg-linear-to-t from-canvas via-transparent to-transparent opacity-50" />
          <div className="relative z-10 flex flex-col items-center gap-2 group-hover:-translate-y-2 transition-transform duration-300">
            <div className="h-16 w-16 rounded-full bg-accent/20 flex items-center justify-center animate-pulse">
              <div className="h-4 w-4 bg-accent rounded-full" />
            </div>
            <span className="bg-black/80 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/10">
              Exact location provided after booking
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

interface HostBioProps {
  host: {
    name: string;
    avatar: string;
    reviews: number;
    description: string;
    createdAt?: string;
  };
}

export function HostBio({ host }: HostBioProps) {
  const joinedDate = host.createdAt
    ? new Date(host.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
      })
    : "";

  return (
    <div className="flex gap-6 items-start">
      <div className="relative shrink-0">
        <img
          src={host.avatar}
          className="w-16 h-16 rounded-full object-cover border-2 border-white/10"
          alt="Venue Foxer"
        />
        <div className="absolute -bottom-1 -right-1 bg-accent text-black rounded-full p-1 border-4 border-surface shadow-sm flex items-center justify-center">
          <span className="material-symbols-outlined text-[14px]">
            verified
          </span>
        </div>
      </div>
      <div className="[&>*:last-child]:mb-0">
        <h3 className="text-xl font-bold text-white mb-1">
          Listed by {host.name}
        </h3>
        {joinedDate && (
          <p className="text-text-muted text-sm mb-4">Joined {joinedDate}</p>
        )}
        {host.reviews > 0 && (
          <div className="flex gap-4 text-sm text-white mb-4">
            <span className="flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px] text-accent">
                star
              </span>{" "}
              {host.reviews} Reviews
            </span>
          </div>
        )}
        {host.description?.trim() && (
          <p className="text-sm text-gray-300 leading-relaxed mb-4">
            {host.description.trim()}
          </p>
        )}
      </div>
    </div>
  );
}

interface CancellationRule {
  hoursBeforeEvent: number;
  refundPercent: number;
}

interface HouseRulesProps {
  policies?: string[];
  cancellationPolicy?: {
    name?: string;
    description?: string;
    rules?: CancellationRule[];
  } | null;
}

function describeCancellationRule({
  hoursBeforeEvent,
  refundPercent,
}: CancellationRule): string {
  const refund = refundPercent > 0 ? `${refundPercent}% refund` : "No refund";
  if (hoursBeforeEvent <= 0)
    return `${refund} if cancelled before the event starts.`;
  const unit = hoursBeforeEvent === 1 ? "hour" : "hours";
  return `${refund} if cancelled at least ${hoursBeforeEvent} ${unit} before the event starts.`;
}

/**
 * What the api refunds (`RefundSvc.computeRefund`): the first matching rule,
 * most hours first, and everything before the start without a policy or
 * without rules (DEC-001). Never promise more than that here (api#433).
 */
function cancellationLines(
  policy: HouseRulesProps["cancellationPolicy"],
): string[] {
  if (!policy || policy.rules?.length === 0)
    return ["Full refund if cancelled before the start."];
  const rules = [...(policy.rules ?? [])].sort(
    (a, b) => b.hoursBeforeEvent - a.hoursBeforeEvent,
  );
  if (!rules.some((rule) => rule.refundPercent > 0))
    return ["Non-refundable. No refunds once booking is confirmed."];
  return rules.map(describeCancellationRule);
}

export function HouseRules({
  policies = [],
  cancellationPolicy,
}: HouseRulesProps) {
  return (
    <div>
      <h3 className="text-2xl font-display font-bold text-white mb-6">
        Things to know
      </h3>
      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <h4 className="font-bold text-white text-sm mb-3">Venue Rules</h4>
          <div className="space-y-2 text-sm text-text-muted">
            {policies.length > 0 ? (
              policies.map((p, i) => <p key={i}>{p}</p>)
            ) : (
              <p>This venue hasn&apos;t listed any rules.</p>
            )}
          </div>
        </div>
        <div>
          <h4 className="font-bold text-white text-sm mb-3">
            Cancellation Policy
            {cancellationPolicy?.name ? ` (${cancellationPolicy.name})` : ""}
          </h4>
          <div className="space-y-2 text-sm text-text-muted">
            {cancellationLines(cancellationPolicy).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
