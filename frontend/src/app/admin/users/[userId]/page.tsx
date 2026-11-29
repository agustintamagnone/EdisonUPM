'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { TopNav } from '@/components/layout/TopNav';
import { useAuth } from '@/components/auth/AuthProvider';
import type { AdminUser } from '@/types';
import { apiErrorMessage } from '@/utils/api';
import { getUserActivity, updateUserBlocked } from '@/utils/admin';
import { formatDate } from '@/utils/ideaDisplay';
import { isIdeaId } from '@/utils/ideas';
import { loginHref } from '@/utils/loginNavigation';
import { useApiResource } from '@/utils/useApiResource';

const buttonStyle = 'inline-flex items-center justify-center rounded-[10px] border border-[#e4e9f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#f4f7fa] disabled:opacity-50';

export default function UserActivityPage() {
  const { userId } = useParams<{ userId: string }>();
  return <UserActivityDetails key={userId} userId={userId} />;
}

function UserActivityDetails({ userId }: { userId: string }) {
  const { user, isRestoring } = useAuth();
  const isAdmin = user?.role === 'ADMINISTRATOR';
  const validId = isIdeaId(userId);
  const loadActivity = useCallback((signal: AbortSignal) => getUserActivity(userId, signal), [userId]);
  const activity = useApiResource(isAdmin && validId ? loadActivity : null, user?.id);
  const [userOverride, setUserOverride] = useState<AdminUser | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState(false);
  const target = userOverride ?? activity.data?.user;

  async function toggleBlocked() {
    if (!target || target.role === 'ADMINISTRATOR' || pending) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      const response = await updateUserBlocked(target.id, !target.blocked);
      setUserOverride(response.user);
      setNotice(response.message);
      setConfirming(false);
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Could not update this account.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7fa]">
      <TopNav activeTab="admin" />
      <main className="mx-auto max-w-[1440px] space-y-6 px-6 py-8 lg:px-[120px]">
        <Link href="/admin" className="text-sm font-semibold text-[#4865ff] hover:underline">← Administrator console</Link>
        {isRestoring ? (
          <p role="status" className="rounded-[16px] bg-white p-8 text-sm text-[#64748b]">Checking administrator access…</p>
        ) : !user ? (
          <section className="rounded-[16px] border border-[#e4e9f0] bg-white p-8">
            <p className="mb-3 text-sm text-[#334155]">Sign in with an administrator account to view user activity.</p>
            <Link href={loginHref(`/admin/users/${userId}`)} className={buttonStyle}>Sign in</Link>
          </section>
        ) : !isAdmin ? (
          <p role="alert" className="rounded-[16px] border border-[#e4e9f0] bg-white p-8 text-sm text-red-700">Administrator access is required.</p>
        ) : !validId ? (
          <p role="alert" className="rounded-[16px] border border-[#e4e9f0] bg-white p-8 text-sm text-red-700">The user link is invalid.</p>
        ) : activity.loading ? (
          <p role="status" className="rounded-[16px] bg-white p-8 text-sm text-[#64748b]">Loading user activity…</p>
        ) : activity.error ? (
          <div role="alert" className="rounded-[16px] bg-white p-8 text-sm text-red-700">
            <p>{apiErrorMessage(activity.error, 'Could not load user activity.')}</p>
            <button type="button" onClick={activity.reload} className="mt-3 font-semibold underline">Try again</button>
          </div>
        ) : !activity.data || !target ? (
          <p className="rounded-[16px] bg-white p-8 text-sm text-[#64748b]">No activity was found for this user.</p>
        ) : (
          <>
            <section className="flex flex-wrap items-start justify-between gap-5 rounded-[16px] border border-[#e4e9f0] bg-white p-6 shadow-card">
              <div>
                <h1 className="font-display text-[28px] font-extrabold text-[#0f1b2d]">{target.fullName}</h1>
                <p className="mt-1 text-sm text-[#64748b]">{target.email} · {target.role}</p>
                <p className="mt-2 text-sm font-semibold text-[#334155]">
                  Account status: <span className={target.blocked ? 'text-red-700' : 'text-green-700'}>{target.blocked ? 'Blocked' : 'Active'}</span>
                </p>
              </div>
              {target.role !== 'ADMINISTRATOR' && (
                <div className="flex flex-wrap items-center gap-2">
                  {confirming ? (
                    <>
                      <span className="text-sm text-[#64748b]">{target.blocked ? 'Unblock this account?' : 'Block this account and hide its content?'}</span>
                      <button type="button" disabled={pending} onClick={() => void toggleBlocked()} className={buttonStyle}>
                        {pending ? 'Saving…' : `Confirm ${target.blocked ? 'unblock' : 'block'}`}
                      </button>
                      <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={buttonStyle}>Cancel</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirming(true)} className={buttonStyle}>
                      {target.blocked ? 'Unblock user' : 'Block user'}
                    </button>
                  )}
                </div>
              )}
              {notice && <p role="status" className="w-full text-sm text-green-700">{notice}</p>}
              {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
            </section>

            <section className="space-y-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0f1b2d]">Ideas ({activity.data.ideaCount})</h2>
                <p className="mt-1 text-sm text-[#64748b]">All ideas are included, including drafts, archived, and currently hidden content.</p>
              </div>
              {activity.data.ideas.length ? activity.data.ideas.map((idea) => (
                <article key={idea.id} className="rounded-[16px] border border-[#e4e9f0] bg-white p-5 shadow-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-[#f4f7fa] px-2.5 py-1 text-xs font-semibold text-[#64748b]">{idea.status}</span>
                      <h3 className="mt-2 font-display text-lg font-bold text-[#0f1b2d]">{idea.title}</h3>
                      <p className="mt-1 text-sm text-[#64748b]">{idea.elevatorPitch}</p>
                    </div>
                    <Link href={`/ideas/${idea.id}`} className={buttonStyle}>Open idea &amp; comments</Link>
                  </div>
                </article>
              )) : <p className="rounded-[16px] bg-white p-5 text-sm text-[#64748b]">This user has not created ideas.</p>}
            </section>

            <section className="space-y-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0f1b2d]">Comments ({activity.data.commentCount})</h2>
                <p className="mt-1 text-sm text-[#64748b]">Comments remain visible here even when blocked content is hidden from other users.</p>
              </div>
              {activity.data.comments.length ? activity.data.comments.map((comment) => {
                const idea = activity.data?.ideas.find((item) => item.id === comment.ideaId);
                return (
                  <article key={comment.id} className="rounded-[16px] border border-[#e4e9f0] bg-white p-5 shadow-card">
                    <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[#334155]">{comment.content}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748b]">
                      <span>{formatDate(comment.createdAt)}{comment.updatedAt ? ' · edited' : ''}{idea ? ` · ${idea.title}` : ''}</span>
                      <Link href={`/ideas/${comment.ideaId}#feedback-section`} className="font-semibold text-[#4865ff] hover:underline">Open comment</Link>
                    </div>
                  </article>
                );
              }) : <p className="rounded-[16px] bg-white p-5 text-sm text-[#64748b]">This user has not posted comments.</p>}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
