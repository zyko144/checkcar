import { Skeleton } from './ui/display';

/** Affiché instantanément pendant le chargement d'une page (aucun écran figé après un clic). */
export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Chargement">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
