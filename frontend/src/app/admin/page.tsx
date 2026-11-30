'use client';

import { useCallback, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { TopNav } from '@/components/layout/TopNav';
import { useAuth } from '@/components/auth/AuthProvider';
import type { Idea } from '@/types';
import { apiErrorMessage } from '@/utils/api';
import { listAdminUsers } from '@/utils/admin';
import { listAllIdeas, saveBasics } from '@/utils/ideas';
import { loginHref } from '@/utils/loginNavigation';
import { useApiResource } from '@/utils/useApiResource';

type AdminTab = 'ideas' | 'users';
const buttonStyle = 'inline-flex items-center justify-center rounded-[10px] bg-[#4865ff] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3144aa] disabled:opacity-50';
const secondaryButton = 'inline-flex items-center justify-center rounded-[10px] border border-[#e4e9f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#f4f7fa] disabled:opacity-50';
const fieldStyle = 'w-full rounded-[10px] border border-[#e4e9f0] bg-white px-3 py-2.5 text-sm text-[#0f1b2d] focus:border-[#4865ff] focus:outline-none focus:ring-2 focus:ring-[#4865ff]/15';

export default function AdminPage() {
  const { user, isRestoring } = useAuth();
  const isAdmin = user?.role === 'ADMINISTRATOR';
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [ideaQuery, setIdeaQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const loadIdeas = useCallback((signal: AbortSignal) => listAllIdeas('', null, signal), []);
  const ideas = useApiResource(isAdmin ? loadIdeas : null, user?.id);
  const loadUsers = useCallback(
    (signal: AbortSignal) => listAdminUsers(ideas.data ?? [], signal),
    [ideas.data],
  );
  const users = useApiResource(isAdmin && activeTab === 'users' && ideas.data ? loadUsers : null, user?.id);

  const [title, setTitle] = useState('');
  const [elevatorPitch, setElevatorPitch] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [solutionDescription, setSolutionDescription] = useState('');
  const [contact, setContact] = useState('');
  const [createError, setCreateError] = useState('');
  const [createdIdea, setCreatedIdea] = useState<Idea | null>(null);
  const [creating, setCreating] = useState(false);

  async function handleCreateIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin || creating) return;
    setCreating(true);
    setCreateError('');
    setCreatedIdea(null);
    try {
      const created = await saveBasics(null, {
        title: title.trim(),
        elevatorPitch: elevatorPitch.trim(),
        problemStatement: problemStatement.trim(),
        solutionDescription: solutionDescription.trim(),
        contact: contact.trim(),
      });
      setCreatedIdea(created);
      setTitle('');
      setElevatorPitch('');
      setProblemStatement('');
      setSolutionDescription('');
      setContact('');
      setShowCreateForm(false);
      ideas.reload();
    } catch (error) {
      setCreateError(apiErrorMessage(error, 'Could not create the idea.'));
      setShowCreateForm(true);
    } finally {
      setCreating(false);
    }
  }

  const search = (value: string) => value.trim().toLocaleLowerCase();
  const filteredIdeas = (ideas.data ?? []).filter((idea) => {
    const term = search(ideaQuery);
    return !term || [
      idea.title, idea.elevatorPitch, idea.status, idea.founder.fullName, idea.founder.role,
    ].some((value) => value.toLocaleLowerCase().includes(term));
  });
  const filteredUsers = (users.data ?? []).filter((candidate) => {
    const term = search(userQuery);
    return !term || [candidate.fullName, candidate.email, candidate.role, candidate.blocked ? 'blocked' : 'active']
      .some((value) => value.toLocaleLowerCase().includes(term));
  });

  return (
    <div className="min-h-screen bg-[#f4f7fa]">
      <TopNav activeTab="admin" />
      <main className="mx-auto max-w-[1440px] space-y-6 px-6 py-8 lg:px-[120px]">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[32px] font-extrabold text-[#0f1b2d]">Admin</h1>
            <p className="mt-1 text-sm text-[#64748b]">Search and manage ideas, users, and activity.</p>
          </div>
          {user?.role === 'ADMINISTRATOR' && (
            <button type="button" onClick={() => { setShowCreateForm((open) => !open); setCreateError(''); }}
              className={buttonStyle}>
              {showCreateForm ? 'Close form' : '+ Create idea'}
            </button>
          )}
        </header>

        {isRestoring ? (
          <p role="status" className="rounded-[16px] bg-white p-8 text-sm text-[#64748b]">Checking administrator access…</p>
        ) : !user ? (
          <section className="rounded-[16px] border border-[#e4e9f0] bg-white p-8">
            <p className="mb-3 text-sm text-[#334155]">Sign in with an administrator account to continue.</p>
            <Link href={loginHref('/admin')} className={buttonStyle}>Sign in</Link>
          </section>
        ) : !isAdmin ? (
          <p role="alert" className="rounded-[16px] border border-[#e4e9f0] bg-white p-8 text-sm text-red-700">Administrator access is required.</p>
        ) : (
          <>
            {createdIdea && (
              <p role="status" className="rounded-[12px] border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                Draft created. <Link className="font-semibold underline" href={`/ideas/${createdIdea.id}`}>Open editor</Link>
                {' · '}<Link className="font-semibold underline" href={`/publish?draft=${createdIdea.id}`}>Continue publication</Link>
              </p>
            )}

            {showCreateForm && (
              <section className="rounded-[16px] border border-[#e4e9f0] bg-white p-6 shadow-card">
                <h2 className="font-display text-xl font-bold text-[#0f1b2d]">Create an idea</h2>
                <p className="mb-5 mt-1 text-sm text-[#64748b]">The new idea will be saved as a draft.</p>
                <form onSubmit={(event) => void handleCreateIdea(event)} className="grid gap-4 md:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-semibold text-[#334155]">
                    Title
                    <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className={fieldStyle} />
                  </label>
                  <label className="space-y-1.5 text-sm font-semibold text-[#334155]">
                    Elevator pitch
                    <input required maxLength={300} value={elevatorPitch} onChange={(event) => setElevatorPitch(event.target.value)} className={fieldStyle} />
                  </label>
                  <label className="space-y-1.5 text-sm font-semibold text-[#334155] md:col-span-2">
                    Problem statement
                    <textarea required maxLength={2000} rows={3} value={problemStatement} onChange={(event) => setProblemStatement(event.target.value)} className={fieldStyle} />
                  </label>
                  <label className="space-y-1.5 text-sm font-semibold text-[#334155] md:col-span-2">
                    Solution description
                    <textarea required maxLength={2000} rows={3} value={solutionDescription} onChange={(event) => setSolutionDescription(event.target.value)} className={fieldStyle} />
                  </label>
                  <label className="space-y-1.5 text-sm font-semibold text-[#334155] md:col-span-2">
                    Contact email <span className="font-normal text-[#64748b]">(optional)</span>
                    <input type="email" maxLength={320} value={contact} onChange={(event) => setContact(event.target.value)} className={fieldStyle} />
                  </label>
                  {createError && <p role="alert" className="text-sm text-red-700 md:col-span-2">{createError}</p>}
                  <div className="flex gap-2 md:col-span-2">
                    <button type="submit" disabled={creating} className={buttonStyle}>{creating ? 'Creating…' : 'Create draft idea'}</button>
                    <button type="button" disabled={creating} onClick={() => setShowCreateForm(false)} className={secondaryButton}>Cancel</button>
                  </div>
                </form>
              </section>
            )}

            <div className="flex gap-2 border-b border-[#d9e0e9]">
              {(['ideas', 'users'] as const).map((tab) => (
                <button key={tab} type="button" onClick={() => setActiveTab(tab)}
                  aria-pressed={activeTab === tab}
                  className={`border-b-2 px-4 py-3 text-sm font-semibold ${activeTab === tab ? 'border-[#4865ff] text-[#4865ff]' : 'border-transparent text-[#64748b] hover:text-[#0f1b2d]'}`}>
                  {tab === 'ideas' ? `Ideas${ideas.data ? ` (${ideas.data.length})` : ''}` : `Users${users.data ? ` (${users.data.length})` : ''}`}
                </button>
              ))}
            </div>

            {activeTab === 'ideas' ? (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="min-w-[240px] flex-1">
                    <span className="sr-only">Search ideas</span>
                    <input type="search" value={ideaQuery} onChange={(event) => setIdeaQuery(event.target.value)}
                      placeholder="Search by idea, description, author, or status…"
                      className={fieldStyle} />
                  </label>
                  <button type="button" onClick={ideas.reload} disabled={ideas.loading} className={secondaryButton}>Refresh</button>
                </div>
                {ideas.loading ? (
                  <p role="status" className="rounded-[16px] bg-white p-8 text-sm text-[#64748b]">Loading ideas…</p>
                ) : ideas.error ? (
                  <div role="alert" className="rounded-[16px] bg-white p-6 text-sm text-red-700">
                    <p>{apiErrorMessage(ideas.error, 'Could not load ideas.')}</p>
                    <button type="button" onClick={ideas.reload} className="mt-2 font-semibold underline">Try again</button>
                  </div>
                ) : filteredIdeas.length ? (
                  <div className="space-y-3">
                    {filteredIdeas.map((idea) => (
                      <article key={idea.id} className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#e4e9f0] bg-white p-5 shadow-card">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-lg font-bold text-[#0f1b2d]">{idea.title}</h2>
                            <span className="rounded-full bg-[#f4f7fa] px-2.5 py-1 text-xs font-semibold text-[#64748b]">{idea.status}</span>
                          </div>
                          <p className="mt-1 break-words text-sm text-[#64748b]">{idea.elevatorPitch}</p>
                          <p className="mt-2 text-xs text-[#64748b]">By {idea.founder.fullName} · {idea.founder.role}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/ideas/${idea.id}`} className={buttonStyle}>Edit idea &amp; comments</Link>
                          <Link href={`/admin/users/${idea.founder.id}`} className={secondaryButton}>Author activity</Link>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-[16px] border border-dashed border-[#cbd5e1] bg-white p-8 text-center text-sm text-[#64748b]">No ideas match this search.</p>
                )}
              </section>
            ) : (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="min-w-[240px] flex-1">
                    <span className="sr-only">Search users</span>
                    <input type="search" value={userQuery} onChange={(event) => setUserQuery(event.target.value)}
                      placeholder="Search by name, email, role, or status…"
                      className={fieldStyle} />
                  </label>
                  <button type="button" onClick={users.reload} disabled={users.loading || !ideas.data} className={secondaryButton}>Refresh users</button>
                </div>
                <p className="text-xs text-[#64748b]">Users who have authored an idea or comment are included, including blocked accounts.</p>
                {ideas.loading || users.loading ? (
                  <p role="status" className="rounded-[16px] bg-white p-8 text-sm text-[#64748b]">Loading users and comment authors…</p>
                ) : ideas.error || users.error ? (
                  <div role="alert" className="rounded-[16px] bg-white p-6 text-sm text-red-700">
                    <p>{apiErrorMessage(ideas.error || users.error, 'Could not load the user list.')}</p>
                    <button type="button" onClick={ideas.error ? ideas.reload : users.reload} className="mt-2 font-semibold underline">Try again</button>
                  </div>
                ) : filteredUsers.length ? (
                  <div className="space-y-3">
                    {filteredUsers.map((candidate) => (
                      <article key={candidate.id} className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#e4e9f0] bg-white p-5 shadow-card">
                        <div>
                          <h2 className="font-display text-lg font-bold text-[#0f1b2d]">{candidate.fullName}</h2>
                          <p className="mt-1 text-sm text-[#64748b]">{candidate.email} · {candidate.role}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${candidate.blocked ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                            {candidate.blocked ? 'Blocked' : 'Active'}
                          </span>
                          <Link href={`/admin/users/${candidate.id}`} className={candidate.role === 'ADMINISTRATOR' ? secondaryButton : buttonStyle}>View activity</Link>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-[16px] border border-dashed border-[#cbd5e1] bg-white p-8 text-center text-sm text-[#64748b]">No users match this search.</p>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
