import { getKnowledge, listKnowledge } from '@checkcar/api-client';
import { serviceSupabase } from './auth';

/**
 * Fiches publiées, lisibles sans compte pour les pages publiques « guides ».
 * Lecture serveur avec filtre strict sur le statut : jamais de brouillon ni de fiche en relecture.
 */
export async function publicGuides() {
  const sb = serviceSupabase();
  return sb ? listKnowledge(sb, { status: 'published', limit: 200 }).catch(() => []) : [];
}

export async function publicGuide(id: string) {
  const sb = serviceSupabase();
  if (!sb || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const k = await getKnowledge(sb, id).catch(() => null);
  return k?.status === 'published' ? k : null;
}
