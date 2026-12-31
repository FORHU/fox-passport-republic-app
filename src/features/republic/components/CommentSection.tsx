"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Pencil, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MentionCandidate, PostComment, ReactionType } from "../types";
import {
  getPostComments,
  addPostComment,
  editPostComment,
  deletePostComment,
  searchMentionCandidates,
  setCommentReaction,
} from "@/shared/api/feed";
import { renderUsernameMentions } from "@/shared/lib/mentions";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { signInThen } from "@/shared/auth/returnTo";
import { ReactionButton } from "./ReactionButton";
import { UNAVAILABLE_COMMENT_MESSAGE } from "@/shared/lib/notificationLink";
import { SOCKET_EVENTS, subscribeRealtime } from "@/shared/lib/realtime";

interface CommentSectionProps {
  postId: string;
  commentsCount: number;
  /** A comment or reply to scroll to and highlight (from a notification). */
  focusCommentId?: string | null;
  onCommentAdded?: () => void;
  /** How many comments a delete removed: 1 for a reply, or 1 plus its
   * replies for a top-level comment (the API removes those too). */
  onCommentDeleted?: (removed: number) => void;
}

/** The DOM id a comment row is rendered with, for scrolling to it. */
export function commentElementId(commentId: string) {
  return `comment-${commentId}`;
}

// The API's top-level page size; a shorter page means there are no more.
const COMMENTS_PAGE = 50;
// How far a notification may page through a very long thread to find its
// comment before giving up (10 x 50 top-level comments).
const MAX_FOCUS_PAGES = 10;
const HIGHLIGHT_MS = 3000;

function containsComment(list: PostComment[], id: string) {
  return list.some(
    (c) => c.id === id || (c.replies ?? []).some((r) => r.id === id),
  );
}

function isMine(user: any, authorId: string) {
  return user?.userId === authorId || user?.id === authorId;
}

function CommentRow({
  comment,
  postId,
  isReply,
  onDeleted,
  onReply,
  onEdited,
  highlighted = false,
}: {
  comment: PostComment;
  postId: string;
  isReply: boolean;
  highlighted?: boolean;
  onDeleted: (id: string) => void;
  onReply?: (comment: PostComment) => void;
  onEdited: (id: string, content: string, updatedAt: string) => void;
}) {
  const { user } = useAuthStore();
  // Older APIs only send isLikedByMe, which reads as a plain like.
  const [myReaction, setMyReaction] = useState<ReactionType | null>(
    comment.myReaction ?? (comment.isLikedByMe ? "like" : null),
  );
  const [likesCount, setLikesCount] = useState(comment.likesCount ?? 0);
  // Someone else's reaction arrives as a new `comment.likesCount` (pushed
  // over the socket, or a refetch); the viewer's own stays as it is.
  useEffect(() => {
    setLikesCount(comment.likesCount ?? 0);
  }, [comment.likesCount]);
  const [deleting, setDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [saving, setSaving] = useState(false);
  const wasEdited =
    comment.updatedAt && comment.updatedAt !== comment.createdAt;

  const initial = comment.author.name
    ? comment.author.name.charAt(0).toUpperCase()
    : "?";
  const dateStr = new Date(comment.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Same six reactions as a post (api#427): shown at once, then the
  // server's answer wins; a failure puts the old state back.
  const handleReact = async (type: ReactionType | null) => {
    if (!user) {
      signInThen(window.location.pathname + window.location.search);
      return;
    }
    const prev = { myReaction, likesCount };
    setMyReaction(type);
    setLikesCount((n) =>
      Math.max(0, n + (type ? 1 : 0) - (prev.myReaction ? 1 : 0)),
    );
    try {
      const res = await setCommentReaction(postId, comment.id, type);
      setMyReaction(res.reaction);
      setLikesCount(res.likesCount);
    } catch {
      setMyReaction(prev.myReaction);
      setLikesCount(prev.likesCount);
      toast.error("Could not react to this comment.");
    }
  };

  const handleSaveEdit = async () => {
    const trimmed = editContent.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      const updated = await editPostComment(postId, comment.id, trimmed);
      onEdited(comment.id, updated.content, updated.updatedAt ?? "");
      setIsEditing(false);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Could not save your comment. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deletePostComment(postId, comment.id);
      onDeleted(comment.id);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Could not delete the comment. Try again."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      id={commentElementId(comment.id)}
      data-highlighted={highlighted || undefined}
      className={isReply ? "ml-8" : ""}
    >
      <div
        className={`flex items-start justify-between gap-2.5 bg-zinc-900/60 p-2.5 rounded-xl border text-xs transition-shadow duration-500 ${
          highlighted
            ? "border-lime-400/70 ring-2 ring-lime-400/40"
            : "border-zinc-800/40"
        }`}
      >
        <div className="flex items-start gap-2.5">
          <div className="w-7 h-7 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center font-bold text-lime-400 text-[11px] shrink-0">
            {initial}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-white">
                {comment.author.name}
              </span>
              <span className="text-[10px] text-zinc-500">{dateStr}</span>
              {wasEdited && !isEditing && (
                <span className="text-[10px] text-zinc-600">(edited)</span>
              )}
            </div>
            {isEditing ? (
              <div className="mt-1 space-y-1.5">
                <input
                  type="text"
                  aria-label="Edit comment"
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  autoFocus
                  className="w-full bg-zinc-950 border border-lime-400/60 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={saving || !editContent.trim()}
                    className="text-[10px] font-bold text-lime-400 hover:text-lime-300 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {saving ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditContent(comment.content);
                      setIsEditing(false);
                    }}
                    className="text-[10px] font-bold text-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-zinc-300 mt-0.5 whitespace-pre-wrap break-words leading-relaxed">
                {renderUsernameMentions(comment.content)}
              </p>
            )}
            {!isEditing && (
              <div className="flex items-center gap-3 mt-1">
                <ReactionButton
                  size="sm"
                  myReaction={myReaction}
                  likesCount={likesCount}
                  onReact={handleReact}
                />
                {!isReply && onReply && (
                  <button
                    type="button"
                    onClick={() => onReply(comment)}
                    className="text-[10px] font-bold text-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    Reply
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {isMine(user, comment.authorId) && !isEditing && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setIsEditing(true)}
              title="Edit comment"
              className="text-zinc-500 hover:text-lime-400 transition-colors p-1"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              title="Delete comment"
              className="text-zinc-500 hover:text-rose-400 transition-colors p-1 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Top-level comments shown at least, when a live change refetches. */
const LIVE_REFETCH_MIN = 50;
/** Several changes in a burst become one refetch. */
const LIVE_REFETCH_DELAY_MS = 300;

/** Comments plus replies, the way the post's commentsCount counts them. */
function countComments(list: PostComment[]): number {
  return list.reduce((n, c) => n + 1 + (c.replies?.length ?? 0), 0);
}

function withLikesCount(
  list: PostComment[],
  commentId: string,
  likesCount: number,
): PostComment[] {
  return list.map((c) =>
    c.id === commentId
      ? { ...c, likesCount }
      : c.replies?.some((r) => r.id === commentId)
        ? {
            ...c,
            replies: c.replies.map((r) =>
              r.id === commentId ? { ...r, likesCount } : r,
            ),
          }
        : c,
  );
}

export function CommentSection({
  postId,
  focusCommentId,
  onCommentAdded,
  onCommentDeleted,
}: CommentSectionProps) {
  const { user } = useAuthStore();
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<PostComment | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionCandidates, setMentionCandidates] = useState<
    MentionCandidate[]
  >([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const cursorPosRef = useRef(0);
  const [highlightId, setHighlightId] = useState<string | null>(null);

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

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!focusCommentId) {
          const data = await getPostComments(postId);
          if (mounted) setComments(data);
          return;
        }
        // Opened from a notification: keep loading pages until the comment
        // (or the reply, which arrives nested under its parent) is in the list.
        let all = await getPostComments(postId, { limit: COMMENTS_PAGE });
        let page = all;
        let pages = 1;
        while (
          !containsComment(all, focusCommentId) &&
          page.length === COMMENTS_PAGE &&
          pages < MAX_FOCUS_PAGES
        ) {
          page = await getPostComments(postId, {
            limit: COMMENTS_PAGE,
            cursor: all[all.length - 1].id,
          });
          all = [...all, ...page];
          pages += 1;
        }
        if (!mounted) return;
        setComments(all);
        if (containsComment(all, focusCommentId)) {
          setHighlightId(focusCommentId);
        } else {
          // Deleted since the notification was sent; the post stays open.
          toast.info(UNAVAILABLE_COMMENT_MESSAGE);
        }
      } catch (err) {
        console.error("Failed to load comments:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [postId, focusCommentId]);

  // Live for everyone else's activity on this post (api#427): a comment's
  // reaction count is patched in place; a comment count that no longer
  // matches what is shown (someone commented, replied or deleted) refetches
  // the list quietly. Public posts only — the server sends nothing else.
  const commentsRef = useRef<PostComment[]>([]);
  commentsRef.current = comments;
  useEffect(() => {
    let refetch: ReturnType<typeof setTimeout> | null = null;
    const stopReactions = subscribeRealtime<{
      postId: string;
      commentId: string;
      likesCount: number;
    }>(SOCKET_EVENTS.COMMENT_REACTIONS_COUNT, (p) => {
      if (p.postId !== postId) return;
      setComments((prev) => withLikesCount(prev, p.commentId, p.likesCount));
    });
    const stopCount = subscribeRealtime<{
      postId: string;
      commentsCount: number;
    }>(SOCKET_EVENTS.POST_COMMENTS_COUNT, (p) => {
      if (p.postId !== postId) return;
      if (countComments(commentsRef.current) === p.commentsCount) return;
      if (refetch) clearTimeout(refetch);
      refetch = setTimeout(() => {
        const shown = commentsRef.current.length;
        getPostComments(postId, {
          limit: Math.max(LIVE_REFETCH_MIN, shown),
        })
          .then(setComments)
          .catch(() => {
            // Best-effort: the next event or a reopen catches up.
          });
      }, LIVE_REFETCH_DELAY_MS);
    });
    return () => {
      stopReactions();
      stopCount();
      if (refetch) clearTimeout(refetch);
    };
  }, [postId]);

  // Once the highlighted row is on screen, bring it into view, then let the
  // highlight fade so it doesn't stay marked for the rest of the visit.
  useEffect(() => {
    if (!highlightId || loading) return;
    document
      .getElementById(commentElementId(highlightId))
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    const t = setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
    return () => clearTimeout(t);
  }, [highlightId, loading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || submitting) return;

    if (!user) {
      setError("Please log in to join the conversation");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const newComment = await addPostComment(
        postId,
        content.trim(),
        replyTarget?.id,
      );
      if (replyTarget) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === replyTarget.id
              ? { ...c, replies: [...(c.replies ?? []), newComment] }
              : c,
          ),
        );
      } else {
        setComments((prev) => [...prev, newComment]);
      }
      setContent("");
      setReplyTarget(null);
      onCommentAdded?.();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Could not post your comment. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const cursor = e.target.selectionStart ?? value.length;
    setContent(value);
    cursorPosRef.current = cursor;

    const uptoCursor = value.slice(0, cursor);
    // {0,32}, not {1,32} — a bare "@" with nothing typed yet should still
    // open the picker (empty-query search), matching ComposePostBox.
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
    inputRef.current?.focus();
  };

  const handleEdited = (
    id: string,
    content: string,
    updatedAt: string,
    parentId?: string,
  ) => {
    setComments((prev) => {
      if (parentId) {
        return prev.map((c) =>
          c.id === parentId
            ? {
                ...c,
                replies: (c.replies ?? []).map((r) =>
                  r.id === id ? { ...r, content, updatedAt } : r,
                ),
              }
            : c,
        );
      }
      return prev.map((c) => (c.id === id ? { ...c, content, updatedAt } : c));
    });
  };

  const handleDeleted = (id: string, parentId?: string) => {
    const removed = parentId
      ? 1
      : 1 + (comments.find((c) => c.id === id)?.replies?.length ?? 0);
    onCommentDeleted?.(removed);
    setComments((prev) => {
      if (parentId) {
        return prev.map((c) =>
          c.id === parentId
            ? { ...c, replies: (c.replies ?? []).filter((r) => r.id !== id) }
            : c,
        );
      }
      return prev.filter((c) => c.id !== id);
    });
  };

  return (
    <div className="pt-3 border-t border-zinc-800/80 mt-3 space-y-3">
      {loading ? (
        <div className="py-2 text-center text-xs text-zinc-500">
          Loading comments...
        </div>
      ) : comments.length === 0 ? (
        <div className="py-2 text-center text-xs text-zinc-500">
          No comments yet. Be the first to chime in!
        </div>
      ) : (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {comments.map((c) => (
            <div key={c.id} className="space-y-2">
              <CommentRow
                comment={c}
                postId={postId}
                isReply={false}
                highlighted={highlightId === c.id}
                onDeleted={(id) => handleDeleted(id)}
                onReply={setReplyTarget}
                onEdited={(id, content, updatedAt) =>
                  handleEdited(id, content, updatedAt)
                }
              />
              {(c.replies ?? []).map((r) => (
                <CommentRow
                  key={r.id}
                  comment={r}
                  postId={postId}
                  isReply
                  highlighted={highlightId === r.id}
                  onDeleted={(id) => handleDeleted(id, c.id)}
                  onEdited={(id, content, updatedAt) =>
                    handleEdited(id, content, updatedAt, c.id)
                  }
                />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Comment Input */}
      <form onSubmit={handleSubmit} className="mt-2 space-y-1.5">
        {replyTarget && (
          <div className="flex items-center justify-between text-[11px] text-zinc-500 px-1">
            <span>
              Replying to{" "}
              <span className="font-bold text-zinc-300">
                {replyTarget.author.name}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
        <div className="relative flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={content}
            onChange={handleContentChange}
            placeholder={
              user
                ? replyTarget
                  ? "Write a reply..."
                  : "Write a comment..."
                : "Log in to comment"
            }
            disabled={!user || submitting}
            className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-lime-400/60 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none transition-colors"
          />
          {mentionQuery !== null && mentionCandidates.length > 0 && (
            <div className="absolute left-0 bottom-full z-20 mb-1 w-56 max-h-48 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl py-1">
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
          <button
            type="submit"
            disabled={!user || !content.trim() || submitting}
            className="px-3.5 py-2 rounded-xl bg-lime-400 text-black font-bold text-xs hover:bg-lime-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0 flex items-center gap-1"
          >
            {submitting ? "..." : "Send"}
            <Send className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      </form>
      {error && <p className="text-[11px] text-rose-400 mt-1">{error}</p>}
    </div>
  );
}
