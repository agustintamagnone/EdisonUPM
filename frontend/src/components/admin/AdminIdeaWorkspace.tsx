'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import { TopNav } from '@/components/layout/TopNav';
import type { DevelopmentStage, Idea, IdeaComment, IdeaTag, UpdateIdeaRequest } from '@/types';
import { ApiError, apiErrorMessage } from '@/utils/api';
import { formatDate, STAGE_LABELS, TAG_LABELS } from '@/utils/ideaDisplay';
import { deleteComment, deleteIdea, getComments, postComment, updateComment, updateIdea } from '@/utils/ideas';
import { useApiResource } from '@/utils/useApiResource';

const stages: DevelopmentStage[] = ['CONCEPT', 'PROTOTYPE', 'MVP_LIVE'];
const tags: IdeaTag[] = ['GREEN_TECH', 'SOFTWARE', 'HARDWARE', 'HEALTH_TECH', 'ED_TECH', 'CIRCULAR_ECONOMY'];
const primary = 'inline-flex items-center justify-center rounded-[10px] bg-[#4865ff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3144aa] disabled:opacity-50';
const secondary = 'inline-flex items-center justify-center rounded-[10px] border border-[#e4e9f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#f4f7fa] disabled:opacity-50';
const field = 'w-full rounded-[10px] border border-[#e4e9f0] bg-white px-3 py-2.5 text-sm text-[#0f1b2d] focus:border-[#4865ff] focus:outline-none focus:ring-2 focus:ring-[#4865ff]/15';

function ideaFormFrom(idea: Idea): UpdateIdeaRequest {
  return {
    title: idea.title,
    elevatorPitch: idea.elevatorPitch,
    problemStatement: idea.problemStatement,
    solutionDescription: idea.solutionDescription,
    contact: idea.contact,
    tags: idea.tags,
    developmentStage: idea.developmentStage,
    mvpUrl: idea.mvpUrl,
    metrics: idea.metrics,
  };
}

export function AdminIdeaWorkspace({ initialIdea }: { initialIdea: Idea }) {
  const router = useRouter();
  const { user, refreshSession } = useAuth();
  const [idea, setIdea] = useState(initialIdea);
  const [form, setForm] = useState(() => ideaFormFrom(initialIdea));
  const [savingIdea, setSavingIdea] = useState(false);
  const [ideaError, setIdeaError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deletingIdea, setDeletingIdea] = useState(false);
  const [deleteIdeaError, setDeleteIdeaError] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [commentError, setCommentError] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [commentMutationError, setCommentMutationError] = useState('');
  const [commentMutationPending, setCommentMutationPending] = useState(false);
  const [confirmCommentDelete, setConfirmCommentDelete] = useState<string | null>(null);
  const requestKey = useRef<{ content: string; id: string } | null>(null);
  const loadComments = useCallback((signal: AbortSignal) => getComments(idea.id, signal), [idea.id]);
  const comments = useApiResource(loadComments, user?.id);

  async function saveIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (user?.role !== 'ADMINISTRATOR' || savingIdea) return;
    setSavingIdea(true);
    setIdeaError('');
    try {
      const updated = await updateIdea(idea.id, {
        ...form,
        title: form.title.trim(),
        elevatorPitch: form.elevatorPitch.trim(),
        problemStatement: form.problemStatement.trim(),
        solutionDescription: form.solutionDescription.trim(),
        contact: form.contact?.trim() || null,
        mvpUrl: form.mvpUrl?.trim() || null,
        metrics: form.metrics.map((metric) => metric.trim()).filter(Boolean),
      });
      setIdea(updated);
      setForm(ideaFormFrom(updated));
    } catch (error) {
      setIdeaError(apiErrorMessage(error, 'Could not save this idea.'));
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await refreshSession();
    } finally {
      setSavingIdea(false);
    }
  }

  async function removeIdea() {
    if (user?.role !== 'ADMINISTRATOR' || deletingIdea) return;
    setDeletingIdea(true);
    setDeleteIdeaError('');
    try {
      await deleteIdea(idea.id);
      router.replace('/admin');
    } catch (error) {
      setDeleteIdeaError(apiErrorMessage(error, 'Could not delete this idea.'));
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await refreshSession();
      setDeletingIdea(false);
    }
  }

  async function createComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = commentInput.trim();
    if (user?.role !== 'ADMINISTRATOR' || postingComment) return;
    if (!content || content.length > 500) {
      setCommentError('Enter a comment of 1 to 500 characters.');
      return;
    }
    if (requestKey.current?.content !== content) requestKey.current = { content, id: crypto.randomUUID() };
    setPostingComment(true);
    setCommentError('');
    try {
      await postComment(idea.id, content, requestKey.current.id);
      requestKey.current = null;
      setCommentInput('');
      comments.reload();
    } catch (error) {
      setCommentError(apiErrorMessage(error, 'Could not post this comment.'));
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await refreshSession();
    } finally {
      setPostingComment(false);
    }
  }

  async function saveComment(event: FormEvent<HTMLFormElement>, commentId: string) {
    event.preventDefault();
    if (user?.role !== 'ADMINISTRATOR' || commentMutationPending) return;
    setCommentMutationPending(true);
    setCommentMutationError('');
    try {
      await updateComment(commentId, editingCommentText);
      setEditingCommentId(null);
      setEditingCommentText('');
      comments.reload();
    } catch (error) {
      setCommentMutationError(apiErrorMessage(error, 'Could not update this comment.'));
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await refreshSession();
    } finally {
      setCommentMutationPending(false);
    }
  }

  async function removeComment(commentId: string) {
    if (user?.role !== 'ADMINISTRATOR' || commentMutationPending) return;
    setCommentMutationPending(true);
    setCommentMutationError('');
    try {
      await deleteComment(commentId);
      setConfirmCommentDelete(null);
      comments.reload();
    } catch (error) {
      setCommentMutationError(apiErrorMessage(error, 'Could not delete this comment.'));
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await refreshSession();
    } finally {
      setCommentMutationPending(false);
    }
  }

  function updateCommentContent(comment: IdeaComment) {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.content);
    setCommentMutationError('');
  }

  return (
    <div className="min-h-screen bg-[#f4f7fa] pb-16">
      <TopNav activeTab="admin" />
      <main className="mx-auto max-w-[1440px] space-y-6 px-6 py-8 lg:px-[120px]">
        <Link href="/admin" className="text-sm font-semibold text-[#4865ff] hover:underline">← Back to admin</Link>
        <header className="rounded-[16px] border border-[#e4e9f0] bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-[28px] font-extrabold text-[#0f1b2d]">{idea.title}</h1>
                <span className="rounded-full bg-[#f4f7fa] px-3 py-1 text-xs font-semibold text-[#64748b]">{idea.status}</span>
              </div>
              <p className="mt-2 text-sm text-[#64748b]">
                Author: <Link href={`/admin/users/${idea.founder.id}`} className="font-semibold text-[#4865ff] hover:underline">{idea.founder.fullName}</Link>
                {' · '}{idea.founder.role}
              </p>
            </div>
            {deleteConfirm ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-red-200 bg-red-50 p-3">
                <span className="text-sm text-red-800">Permanently delete this idea and its comments?</span>
                <button type="button" disabled={deletingIdea} onClick={() => void removeIdea()} className="rounded-[8px] bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {deletingIdea ? 'Deleting…' : 'Confirm delete'}
                </button>
                <button type="button" disabled={deletingIdea} onClick={() => setDeleteConfirm(false)} className={secondary}>Cancel</button>
              </div>
            ) : (
              <button type="button" onClick={() => { setDeleteIdeaError(''); setDeleteConfirm(true); }}
                className="rounded-[10px] border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">
                Delete idea
              </button>
            )}
          </div>
          {deleteIdeaError && <p role="alert" className="mt-3 text-sm text-red-700">{deleteIdeaError}</p>}
        </header>

        <section className="rounded-[16px] border border-[#e4e9f0] bg-white p-6 shadow-card">
          <h2 className="mb-5 font-display text-xl font-bold text-[#0f1b2d]">Edit idea</h2>
          <form onSubmit={(event) => void saveIdea(event)} className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5 text-sm font-semibold text-[#334155]">
              Title
              <input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={field} />
            </label>
            <label className="space-y-1.5 text-sm font-semibold text-[#334155]">
              Elevator pitch
              <input required maxLength={300} value={form.elevatorPitch} onChange={(event) => setForm({ ...form, elevatorPitch: event.target.value })} className={field} />
            </label>
            <label className="space-y-1.5 text-sm font-semibold text-[#334155] md:col-span-2">
              Problem statement
              <textarea required maxLength={2000} rows={3} value={form.problemStatement} onChange={(event) => setForm({ ...form, problemStatement: event.target.value })} className={field} />
            </label>
            <label className="space-y-1.5 text-sm font-semibold text-[#334155] md:col-span-2">
              Solution description
              <textarea required maxLength={2000} rows={3} value={form.solutionDescription} onChange={(event) => setForm({ ...form, solutionDescription: event.target.value })} className={field} />
            </label>
            <label className="space-y-1.5 text-sm font-semibold text-[#334155]">
              Contact email
              <input type="email" maxLength={2000} value={form.contact ?? ''} onChange={(event) => setForm({ ...form, contact: event.target.value })} className={field} />
            </label>
            <label className="space-y-1.5 text-sm font-semibold text-[#334155]">
              MVP URL
              <input type="url" maxLength={2048} value={form.mvpUrl ?? ''} onChange={(event) => setForm({ ...form, mvpUrl: event.target.value })} className={field} />
            </label>
            <label className="space-y-1.5 text-sm font-semibold text-[#334155]">
              Development stage
              <select value={form.developmentStage ?? ''} onChange={(event) => setForm({ ...form, developmentStage: event.target.value ? event.target.value as DevelopmentStage : null })} className={field}>
                <option value="">Not set</option>
                {stages.map((stage) => <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>)}
              </select>
            </label>
            <fieldset className="md:col-span-2">
              <legend className="mb-2 text-sm font-semibold text-[#334155]">Tags</legend>
              <div className="flex flex-wrap gap-3">
                {tags.map((tag) => (
                  <label key={tag} className="inline-flex items-center gap-2 text-sm text-[#334155]">
                    <input type="checkbox" checked={form.tags.includes(tag)} onChange={(event) => setForm({
                      ...form,
                      tags: event.target.checked ? [...form.tags, tag] : form.tags.filter((current) => current !== tag),
                    })} />
                    {TAG_LABELS[tag]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="space-y-1.5 text-sm font-semibold text-[#334155] md:col-span-2">
              Metrics (one per line)
              <textarea rows={3} value={form.metrics.join('\n')} onChange={(event) => setForm({ ...form, metrics: event.target.value.split('\n') })} className={field} />
            </label>
            {ideaError && <p role="alert" className="text-sm text-red-700 md:col-span-2">{ideaError}</p>}
            <div className="md:col-span-2">
              <button type="submit" disabled={savingIdea} className={primary}>{savingIdea ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </section>

        <section id="feedback-section" className="space-y-4 rounded-[16px] border border-[#e4e9f0] bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0f1b2d]">Comments</h2>
              <p className="mt-1 text-sm text-[#64748b]">Admin view includes comments hidden from regular users.</p>
            </div>
            {comments.data && <span className="rounded-full bg-[#e8ebfe] px-3 py-1 text-xs font-bold text-[#4865ff]">{comments.data.count}</span>}
          </div>

          <form onSubmit={(event) => void createComment(event)} className="space-y-3 rounded-[12px] bg-[#f4f7fa] p-4">
            <label htmlFor="admin-new-comment" className="block text-sm font-semibold text-[#334155]">Add a comment as {user?.fullName}</label>
            <textarea id="admin-new-comment" required maxLength={500} rows={3} value={commentInput} disabled={postingComment}
              onChange={(event) => { setCommentInput(event.target.value); setCommentError(''); }}
              placeholder="Write a comment…"
              className={field} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#64748b]">{commentInput.length}/500</span>
              <button type="submit" disabled={postingComment || !commentInput.trim()} className={primary}>{postingComment ? 'Posting…' : 'Add comment'}</button>
            </div>
          </form>
          {commentError && <p role="alert" className="text-sm text-red-700">{commentError}</p>}
          {commentMutationError && <p role="alert" className="text-sm text-red-700">{commentMutationError}</p>}
          {comments.loading ? (
            <p role="status" className="text-sm text-[#64748b]">Loading comments…</p>
          ) : comments.error ? (
            <div role="alert" className="text-sm text-red-700">
              <p>{apiErrorMessage(comments.error, 'Could not load comments.')}</p>
              <button type="button" onClick={comments.reload} className="mt-2 font-semibold underline">Try again</button>
            </div>
          ) : comments.data?.comments.length ? (
            <div className="space-y-3">
              {comments.data.comments.map((comment) => (
                <article key={comment.id} className="rounded-[12px] border border-[#e4e9f0] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm">
                      <Link href={`/admin/users/${comment.author.id}`} className="font-semibold text-[#4865ff] hover:underline">{comment.author.fullName}</Link>
                      <span className="ml-2 text-[#64748b]">{comment.author.role} · {formatDate(comment.createdAt)}{comment.updatedAt ? ' · edited' : ''}</span>
                    </div>
                    {editingCommentId !== comment.id && (
                      <div className="flex gap-3">
                        <button type="button" onClick={() => updateCommentContent(comment)} className="text-xs font-semibold text-[#4865ff] hover:underline">Edit</button>
                        {confirmCommentDelete === comment.id ? (
                          <>
                            <button type="button" disabled={commentMutationPending} onClick={() => void removeComment(comment.id)} className="text-xs font-semibold text-red-700 hover:underline">
                              {commentMutationPending ? 'Deleting…' : 'Confirm delete'}
                            </button>
                            <button type="button" disabled={commentMutationPending} onClick={() => setConfirmCommentDelete(null)} className="text-xs font-semibold text-[#64748b] hover:underline">Cancel</button>
                          </>
                        ) : (
                          <button type="button" onClick={() => { setConfirmCommentDelete(comment.id); setCommentMutationError(''); }} className="text-xs font-semibold text-red-700 hover:underline">Delete</button>
                        )}
                      </div>
                    )}
                  </div>
                  {editingCommentId === comment.id ? (
                    <form onSubmit={(event) => void saveComment(event, comment.id)} className="mt-3 space-y-2">
                      <textarea required maxLength={500} rows={3} value={editingCommentText} disabled={commentMutationPending}
                        onChange={(event) => setEditingCommentText(event.target.value)} className={field} />
                      <div className="flex gap-2">
                        <button type="submit" disabled={commentMutationPending || !editingCommentText.trim()} className={primary}>{commentMutationPending ? 'Saving…' : 'Save comment'}</button>
                        <button type="button" disabled={commentMutationPending} onClick={() => { setEditingCommentId(null); setEditingCommentText(''); }} className={secondary}>Cancel</button>
                      </div>
                    </form>
                  ) : <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#334155]">{comment.content}</p>}
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-[10px] bg-[#f4f7fa] p-4 text-sm text-[#64748b]">No comments yet.</p>
          )}
        </section>
      </main>
    </div>
  );
}
