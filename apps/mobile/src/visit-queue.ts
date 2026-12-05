/** Logique pure de la file hors ligne des visites (testée). */
export type QueuedVisitOp = {
  itemId: string;
  caseId: string;
  status: string;
  note: string | null;
  photoPath: string | null;
  /** Photo prise hors ligne, copiée dans le stockage de l'app, pas encore envoyée. */
  localPhoto?: string | null;
  at: string;
};

/** Une seule opération par point de contrôle : la plus récente gagne, une photo locale non envoyée est conservée. */
export function mergeOp(queue: QueuedVisitOp[], op: QueuedVisitOp): QueuedVisitOp[] {
  const prev = queue.find((q) => q.itemId === op.itemId);
  const merged = {
    ...op,
    localPhoto: op.localPhoto ?? (op.photoPath ? null : (prev?.localPhoto ?? null)),
  };
  return [...queue.filter((q) => q.itemId !== op.itemId), merged];
}

/** Erreur réseau (hors ligne, délai dépassé) plutôt que refus du serveur : seule cette famille est mise en file. */
export function isNetworkError(e: unknown) {
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? '');
  return /network request failed|failed to fetch|network ?error|timeout|timed out|abort|offline|ENOTFOUND|ECONN/i.test(
    m,
  );
}
