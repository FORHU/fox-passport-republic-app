"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Globe2,
  Images,
  Lock,
  Megaphone,
  Plus,
  Send,
  Tag as TagIcon,
  Users,
  X,
} from "lucide-react";
import {
  PostType,
  PostVisibility,
  CreatePostPayload,
  MentionCandidate,
} from "@/features/republic/types";
import { createPost, searchMentionCandidates } from "@/shared/api/feed";
import {
  PhotoTagEditor,
  type PendingMediaTag,
} from "@/features/republic/components/PhotoTagEditor";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { signInThen } from "@/shared/auth/returnTo";
import { hasPermission } from "@/shared/lib/permissions";
import api from "@/shared/lib/axios";
import { getApiErrorMessage, uploadErrorMessage } from "@/shared/lib/apiError";
import { POST_MAX, POST_MESSAGE } from "@/shared/lib/limits";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";
import {
  CascadingLocationFields,
  type LocationValue,
} from "@/shared/components/ui/CascadingLocationFields";
import { checkUploadFile, UPLOAD_ACCEPT } from "@/shared/lib/uploadRules";
import { isVideoUrl } from "@/shared/lib/media";
import {
  PostingProgress,
  UPLOAD_SHARE,
  type PostingState,
} from "@/features/republic/components/PostingProgress";

const NO_PLACE: LocationValue = {
  country: "Philippines",
  state: "",
  city: "",
};

/** How long "Posted." stays before the composer resets (mobile#497). */
const POSTED_PAUSE_MS = 600;

interface PostBar {
  state: PostingState;
  progress: number | null;
  failedLabel?: string;
}

interface PendingTag extends PendingMediaTag {
  mediaUrl: string;
}

export interface ResourceOption {
  id: string | number;
  name?: string;
  title?: string;
}

export interface ComposePostBoxProps {
  onPostCreated?: () => void;
  /** Rendered inside ComposePostModal, which already supplies the card
   * chrome (border, background, header) — drops this component's own so
   * they don't double up. */
  embedded?: boolean;
  /** Closes the containing modal after a successful post. Only meaningful
   * alongside `embedded`. */
  onClose?: () => void;

  fetchVenues?: (ownerId: string) => Promise<ResourceOption[]>;
  fetchAssets?: (ownerId: string) => Promise<ResourceOption[]>;
  fetchServices?: (ownerId: string) => Promise<ResourceOption[]>;
  fetchEvents?: (ownerId: string) => Promise<ResourceOption[]>;
}

export function ComposePostBox({
  onPostCreated,
  embedded = false,
  onClose,
  fetchVenues,
  fetchAssets,
  fetchServices,
  fetchEvents,
}: ComposePostBoxProps) {
  const { user } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<PostType>("citizen_experience");
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>("public");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [mediaTags, setMediaTags] = useState<PendingTag[]>([]);
  const [taggingUrl, setTaggingUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [postBar, setPostBar] = useState<PostBar | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(embedded);
  const [resourceId, setResourceId] = useState("");
  const [videoPlace, setVideoPlace] = useState<LocationValue>(NO_PLACE);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionCandidates, setMentionCandidates] = useState<
    MentionCandidate[]
  >([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cursorPosRef = useRef(0);

  useEffect(() => {
    if (mentionQuery === null) {
      setMentionCandidates([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchMentionCandidates(mentionQuery)
        .then((results) => {
          if (!cancelled) setMentionCandidates(results);
        })
        .catch(() => {
          if (!cancelled) setMentionCandidates([]);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mentionQuery]);

  const RESOURCE_CONFIG: Partial<
    Record<
      PostType,
      {
        field: "venueId" | "assetId" | "serviceId" | "eventId";
        label: string;
        createHref: string;
        emptyMessage: string;
        fetcher?: (ownerId: string) => Promise<ResourceOption[]>;
      }
    >
  > = {
    venue_spotlight: {
      field: "venueId",
      label: "Venue",
      createHref: "/venue-foxer/create-venue",
      emptyMessage: "You don't have any venues yet.",
      fetcher: fetchVenues,
    },
    gear_offering: {
      field: "assetId",
      label: "Gear",
      createHref: "/foxer/create-listing",
      emptyMessage: "You don't have any gear listings yet.",
      fetcher: fetchAssets,
    },
    service_offering: {
      field: "serviceId",
      label: "Service",
      createHref: "/foxer/create-service",
      emptyMessage: "You don't have any service listings yet.",
      fetcher: fetchServices,
    },
    event_announcement: {
      field: "eventId",
      label: "Event",
      createHref: "/foxer/create-event",
      emptyMessage:
        "No scheduled events yet — they appear here once someone books your event template.",
      fetcher: fetchEvents,
    },
  };

  const resourceConfig = RESOURCE_CONFIG[type];
  // A linked venue or event says where a video was taken; otherwise the
  // poster picks the city (api#646).
  const needsPlace =
    mediaUrls.some(isVideoUrl) &&
    resourceConfig?.field !== "venueId" &&
    resourceConfig?.field !== "eventId";
  const { data: resourceOptions = [], isLoading: resourceLoading } = useQuery({
    queryKey: ["compose-resource", resourceConfig?.field, user?.id],
    queryFn: () => resourceConfig?.fetcher?.(user!.id) ?? Promise.resolve([]),
    enabled: !!user?.id && !!resourceConfig && !!resourceConfig.fetcher,
    staleTime: 30_000,
  });

  if (!user) {
    return (
      <div className="w-full rounded-2xl bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 border border-zinc-800 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-lime-400/10 border border-lime-400/30 flex items-center justify-center text-lime-400">
            <Megaphone className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">
              Join Republic Foxer
            </h4>
            <p className="text-xs text-zinc-400">
              Share your venue experiences and gear offerings.
            </p>
          </div>
        </div>
        <button
          onClick={() =>
            signInThen(window.location.pathname + window.location.search)
          }
          className="px-4 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-black font-extrabold text-xs transition-all shadow-md shrink-0"
        >
          Sign In to Post
        </button>
      </div>
    );
  }

  const roleTypes = user.roleType ?? [];
  // Mirrors the API (FeedSvc.createPost): investors, and anyone holding
  // `feed:post-for-anyone`, may post every marketplace type.
  const isPartner =
    roleTypes.includes("investor") ||
    hasPermission(user, "feed:post-for-anyone");
  const isVenueFoxer = isPartner || roleTypes.includes("venueFoxer");
  // A Provider posts both gear and service offerings (performer listings are
  // Service rows, so they share service_offering) — see feed.service.ts.
  const isProvider = isPartner || roleTypes.includes("providerFoxer");
  const isEventFoxer = isPartner || roleTypes.includes("eventFoxer");

  const postOptions: Array<{
    type: PostType;
    label: string;
    /** Material Symbols icon name — StyledSelect renders this via its own
     * `material-symbols-outlined` span, not a Lucide component. */
    icon: string;
  }> = [
    { type: "citizen_experience", label: "Citizen Story", icon: "edit_note" },
    { type: "review_share", label: "Share Review", icon: "star" },
    { type: "poll", label: "Create Poll", icon: "checklist" },
    ...(isVenueFoxer
      ? [
          {
            type: "venue_spotlight" as PostType,
            label: "Spotlight Venue",
            icon: "location_on",
          },
        ]
      : []),
    ...(isProvider
      ? [
          {
            type: "gear_offering" as PostType,
            label: "Offer Gear",
            icon: "speaker",
          },
        ]
      : []),
    ...(isProvider
      ? [
          {
            type: "service_offering" as PostType,
            label: "Offer Service",
            icon: "build",
          },
        ]
      : []),
    ...(isEventFoxer
      ? [
          {
            type: "event_announcement" as PostType,
            label: "Announce Event",
            icon: "celebration",
          },
        ]
      : []),
    ...(isPartner
      ? [
          {
            type: "partner_announcement" as PostType,
            label: "Partner Backing",
            icon: "handshake",
          },
        ]
      : []),
  ];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const problem = Array.from(files)
      .map((file) => checkUploadFile(file, "media"))
      .find(Boolean);
    if (problem) {
      setError(problem);
      setPostBar(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setUploading(true);
    setError(null);

    // Every file's size, so the bar moves with the bytes sent, not the count
    // of files done (mobile#497). The last 5% waits for the server's answer:
    // the Next proxy receives the whole body before it forwards it.
    const picked = Array.from(files);
    const total = picked.reduce((sum, f) => sum + f.size, 0);
    const sent = picked.map(() => 0);
    const report = () => {
      if (total <= 0) return;
      const done = sent.reduce((sum, n) => sum + n, 0);
      setPostBar({
        state: "uploading",
        progress: UPLOAD_SHARE * Math.min(1, done / total),
      });
    };
    setPostBar({ state: "uploading", progress: total > 0 ? 0 : null });

    try {
      const uploadPromises = picked.map(async (file, i) => {
        const formData = new FormData();
        formData.append("file", file);
        const res = await api.post("/files/upload-direct", formData, {
          headers: { "Content-Type": "multipart/form-data" },
          onUploadProgress: (event) => {
            sent[i] = Math.min(event.loaded, file.size);
            report();
          },
        });
        return res.data.file?.url || res.data.url;
      });

      const uploaded = await Promise.all(uploadPromises);
      const validUrls = uploaded.filter(Boolean) as string[];
      setMediaUrls((prev) => [...prev, ...validUrls]);
      // The files are on the post now; the bar comes back when it is sent.
      setPostBar(null);
    } catch (err: any) {
      console.error("Upload error:", err);
      setError(uploadErrorMessage(err));
      setPostBar({
        state: "failed",
        progress: null,
        failedLabel: "We couldn't upload that. Try again.",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeMedia = (idx: number) => {
    const removedUrl = mediaUrls[idx];
    setMediaUrls((prev) => prev.filter((_, i) => i !== idx));
    setMediaTags((prev) => prev.filter((t) => t.mediaUrl !== removedUrl));
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const cursor = e.target.selectionStart;
    setContent(value);
    cursorPosRef.current = cursor;

    const uptoCursor = value.slice(0, cursor);
    const match = uptoCursor.match(/@([a-zA-Z0-9_]{0,32})$/);
    setMentionQuery(match ? match[1] : null);
  };

  const insertMention = (username: string) => {
    const cursor = cursorPosRef.current;
    const before = content
      .slice(0, cursor)
      .replace(/@([a-zA-Z0-9_]{1,32})$/, `@${username} `);
    const after = content.slice(cursor);
    setContent(before + after);
    setMentionQuery(null);
    setMentionCandidates([]);
    textareaRef.current?.focus();
  };

  const trimmedPollOptions = pollOptions
    .map((o) => o.trim())
    .filter((o) => o.length > 0);
  const isPollValid =
    type !== "poll" ||
    (trimmedPollOptions.length >= 2 &&
      new Set(trimmedPollOptions.map((o) => o.toLowerCase())).size ===
        trimmedPollOptions.length);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!content.trim() && mediaUrls.length === 0) || submitting) return;
    // A failure from an earlier attempt doesn't belong next to a new error.
    setPostBar(null);
    if (resourceConfig && !resourceId) {
      setError(`Select a ${resourceConfig.label.toLowerCase()} to spotlight.`);
      return;
    }
    if (type === "poll" && !isPollValid) {
      setError("Add at least 2 unique poll options.");
      return;
    }
    if (needsPlace && !videoPlace.city) {
      setError("Choose the city where this video was taken.");
      return;
    }
    if (content.trim().length > POST_MAX) {
      setError(POST_MESSAGE);
      return;
    }

    setSubmitting(true);
    setError(null);
    // The files are already up, so the bar starts where their upload ends;
    // a text-only post has nothing to measure.
    setPostBar({
      state: "posting",
      progress: mediaUrls.length > 0 ? UPLOAD_SHARE : null,
    });

    const payload: CreatePostPayload = {
      type,
      content: content.trim(),
      mediaUrls,
      visibility,
      ...(resourceConfig ? { [resourceConfig.field]: resourceId } : {}),
      ...(mediaTags.length > 0
        ? {
            mediaTags: mediaTags.map(({ mediaUrl, userId, x, y }) => ({
              mediaUrl,
              userId,
              x,
              y,
            })),
          }
        : {}),
      ...(type === "poll" ? { pollOptions: trimmedPollOptions } : {}),
      ...(needsPlace
        ? {
            location: {
              city: videoPlace.city,
              province: videoPlace.state || undefined,
              country: videoPlace.country,
            },
          }
        : {}),
    };

    try {
      await createPost(payload);
      // Full, and "Posted." for a moment, so the person sees it went.
      setPostBar({ state: "posted", progress: 1 });
      await new Promise((resolve) => setTimeout(resolve, POSTED_PAUSE_MS));
      setPostBar(null);
      setContent("");
      setMediaUrls([]);
      setMediaTags([]);
      setResourceId("");
      setVideoPlace(NO_PLACE);
      setVisibility("public");
      setPollOptions(["", ""]);
      setIsExpanded(false);
      onPostCreated?.();
      onClose?.();
    } catch (err: unknown) {
      setPostBar({ state: "failed", progress: null });
      setError(
        getApiErrorMessage(
          err,
          "Could not publish your post. Check your connection and try again.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={
        embedded
          ? "w-full"
          : "w-full rounded-2xl bg-zinc-900/90 border border-zinc-800/80 p-4 sm:p-5 shadow-xl"
      }
    >
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <StyledSelect
            value={type}
            options={postOptions.map((opt) => ({
              value: opt.type,
              label: opt.label,
              icon: opt.icon,
            }))}
            onChange={(v) => {
              setType(v as PostType);
              setIsExpanded(true);
              setResourceId("");
            }}
          />
        </div>

        {resourceConfig && (
          <div className="mb-3">
            {resourceLoading ? (
              <p className="text-xs text-zinc-500 px-1">
                Loading your {resourceConfig.label.toLowerCase()} listings…
              </p>
            ) : resourceOptions.length === 0 ? (
              <div className="flex items-center justify-between gap-2 text-xs bg-zinc-800/40 border border-zinc-700/60 rounded-xl px-3 py-2.5">
                <span className="text-zinc-400">
                  {resourceConfig.emptyMessage}
                </span>
                <Link
                  href={resourceConfig.createHref}
                  className="text-lime-400 font-bold hover:underline shrink-0"
                >
                  Create one
                </Link>
              </div>
            ) : (
              <StyledSelect
                value={resourceId}
                onChange={setResourceId}
                placeholder={`Select a ${resourceConfig.label.toLowerCase()} to spotlight…`}
                options={resourceOptions.map((r) => ({
                  value: String(r.id),
                  label: r.name || r.title || String(r.id),
                }))}
              />
            )}
          </div>
        )}

        <div className="relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleContentChange}
            onFocus={() => setIsExpanded(true)}
            autoFocus={embedded}
            placeholder={
              type === "poll"
                ? "Ask the Republic a question..."
                : type === "partner_announcement"
                  ? "Share co-production opportunities, funding terms, or packages..."
                  : type === "venue_spotlight"
                    ? "Tell citizens about your space, upcoming weekend slots, and amenities..."
                    : "What's happening in the Republic? Share an experience, tip, or story..."
            }
            rows={embedded ? 8 : isExpanded ? 3 : 2}
            className="w-full bg-zinc-800/60 border border-zinc-700/60 rounded-xl p-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-lime-400/60 transition-all resize-none"
          />

          {mentionQuery !== null && mentionCandidates.length > 0 && (
            <div className="absolute left-0 top-full z-20 mt-1 w-56 max-h-48 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl py-1">
              {mentionCandidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => insertMention(c.username || c.name)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-zinc-800 transition-colors"
                >
                  <div className="h-6 w-6 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-[10px] font-bold text-zinc-400 shrink-0 overflow-hidden">
                    {c.imgId ? (
                      <Image
                        src={c.imgId}
                        alt=""
                        width={24}
                        height={24}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      c.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {c.name}
                    </p>
                    {c.username && (
                      <p className="text-[10px] text-zinc-500 truncate">
                        @{c.username}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {mediaUrls.length > 0 && (
          <div className="flex gap-2 flex-wrap mt-2.5">
            {mediaUrls.map((url, idx) => {
              const tagCount = mediaTags.filter(
                (t) => t.mediaUrl === url,
              ).length;
              return (
                <div
                  key={idx}
                  className="relative w-20 h-20 rounded-lg overflow-hidden border border-zinc-700 group"
                >
                  {isVideoUrl(url) ? (
                    <video
                      src={url}
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Image
                      src={url}
                      alt=""
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(idx)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ✕
                  </button>
                  {!isVideoUrl(url) && (
                    <button
                      type="button"
                      onClick={() => setTaggingUrl(url)}
                      title="Tag people"
                      className={`absolute bottom-1 left-1 flex items-center gap-0.5 rounded-full bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white transition-opacity ${
                        tagCount > 0
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      <TagIcon className="h-2.5 w-2.5" strokeWidth={2} />
                      {tagCount > 0 && tagCount}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {type === "poll" && (
          <div className="mt-2.5 space-y-1.5">
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) =>
                      prev.map((o, i) => (i === idx ? e.target.value : o)),
                    )
                  }
                  maxLength={120}
                  placeholder={`Option ${idx + 1}`}
                  className="flex-1 bg-zinc-800/60 border border-zinc-700/60 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-lime-400/60 transition-all"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove option"
                    className="h-7 w-7 shrink-0 flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>
            ))}
            {pollOptions.length < 10 && (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ""])}
                className="flex items-center gap-1.5 text-xs font-bold text-lime-400 hover:text-lime-300 transition-colors py-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                Add Option
              </button>
            )}
          </div>
        )}

        {taggingUrl && (
          <PhotoTagEditor
            mediaUrl={taggingUrl}
            tags={mediaTags
              .filter((t) => t.mediaUrl === taggingUrl)
              .map(({ userId, x, y, name, username, imgId }) => ({
                userId,
                x,
                y,
                name,
                username,
                imgId,
              }))}
            onChange={(updated) => {
              const activeUrl = taggingUrl;
              setMediaTags((prev) => [
                ...prev.filter((t) => t.mediaUrl !== activeUrl),
                ...updated.map((t) => ({ ...t, mediaUrl: activeUrl })),
              ]);
            }}
            onClose={() => setTaggingUrl(null)}
          />
        )}

        {needsPlace && (
          <div className="mt-3 space-y-2">
            <p className="text-xs font-bold text-white">
              Where was this video taken?
            </p>
            <CascadingLocationFields
              value={videoPlace}
              onChange={setVideoPlace}
              strict
            />
          </div>
        )}

        {postBar && (
          <PostingProgress
            state={postBar.state}
            progress={postBar.progress}
            failedLabel={postBar.failedLabel}
          />
        )}

        <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-zinc-800/60">
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              multiple
              accept={UPLOAD_ACCEPT.media}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1 text-xs text-zinc-400 hover:text-lime-400 transition-colors py-1 px-2 rounded-lg hover:bg-zinc-800/60"
            >
              <Images className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="text-xs">
                {uploading ? "Uploading..." : "Add Photos"}
              </span>
            </button>

            <div className="flex items-center gap-1 text-xs text-zinc-400 py-1 px-2 rounded-lg bg-zinc-800/40">
              {visibility === "public" ? (
                <Globe2 className="h-3.5 w-3.5" strokeWidth={2} />
              ) : visibility === "followers" ? (
                <Users className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <Lock className="h-3.5 w-3.5" strokeWidth={2} />
              )}
              <StyledSelect
                value={visibility}
                onChange={(v) => setVisibility(v as PostVisibility)}
                options={[
                  { value: "public", label: "Public" },
                  { value: "followers", label: "Followers" },
                  { value: "only_me", label: "Only Me" },
                ]}
                className="w-auto bg-transparent border-0 rounded-md px-1 py-0 text-xs text-zinc-300"
                panelClassName="w-32"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={
              (!content.trim() && mediaUrls.length === 0) ||
              submitting ||
              uploading ||
              !isPollValid ||
              !!(resourceConfig && (resourceLoading || !resourceId))
            }
            className="ml-auto px-4 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-40 disabled:cursor-not-allowed text-black font-extrabold text-xs transition-all shadow-md flex items-center gap-1.5"
          >
            {submitting ? "Publishing..." : "Post to Republic"}
            <Send className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>

        {error && <p className="text-xs text-rose-400 mt-2">{error}</p>}
      </form>

      <style jsx global>{`
        .post-type-scrollbar::-webkit-scrollbar {
          height: 6px;
        }
        .post-type-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .post-type-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.18);
          border-radius: 20px;
        }
        .post-type-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(196, 232, 90, 0.4);
        }
        .post-type-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
        }
      `}</style>
    </div>
  );
}
