import { apiJson, type ApiPath } from '@/utils/api';
import { csrfHeaders } from '@/utils/auth';
import type { AdminUser, IdeaSummary, UserActivity } from '@/types';
import type { AuthUser } from '@/utils/auth';
import { getComments } from '@/utils/ideas';

export function getUserActivity(userId: string, signal?: AbortSignal) {
  return apiJson<UserActivity>(`/api/users/${encodeURIComponent(userId)}/activity`, { signal });
}

export async function updateUserBlocked(userId: string, blocked: boolean) {
  const headers = await csrfHeaders();
  headers['Content-Type'] = 'application/json';
  return apiJson<{ message: string; user: AdminUser }>(`/api/users/${encodeURIComponent(userId)}/blocked` as ApiPath, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ blocked }),
  });
}

export async function listAdminUsers(ideas: IdeaSummary[], signal: AbortSignal): Promise<AdminUser[]> {
  const users = new Map<string, AdminUser>();
  const addUser = (user: AuthUser) => users.set(user.id, { ...user, blocked: user.blocked ?? false });
  for (const idea of ideas) addUser(idea.founder);

  let nextIdea = 0;
  const workerCount = Math.min(8, ideas.length);
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (nextIdea < ideas.length) {
      const idea = ideas[nextIdea];
      nextIdea += 1;
      const comments = await getComments(idea.id, signal);
      for (const comment of comments.comments) addUser(comment.author);
    }
  }));

  return [...users.values()].sort((first, second) => first.fullName.localeCompare(second.fullName));
}
