import { ExternalLink, Lock, Search, Sparkles } from 'lucide-react';
import { similarSearch, type CaseValues } from '@checkcar/domain';
import { buttonClass } from '../ui/button';
import { Badge, Card } from '../ui/display';

/** Liens de recherche pré-remplis (pas de scraping) + aperçu verrouillé de la future recherche automatique. */
export function SimilarListings({ values }: { values: CaseValues }) {
  const s = similarSearch(values);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Search className="size-5" aria-hidden /> Annonces similaires moins chères
        </h2>
        {!s ? (
          <p className="text-sm text-muted">
            Renseignez au moins la marque et le modèle pour lancer la recherche.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">
              Recherche ouverte sur le site choisi avec : {s.criteria.join(' · ')}.
            </p>
            <div className="flex flex-wrap gap-2">
              {s.links.map((l) => (
                <a
                  key={l.site}
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={buttonClass('secondary', 'sm')}
                >
                  {l.label} <ExternalLink className="size-3.5" aria-hidden />
                </a>
              ))}
            </div>
            <p className="text-xs text-muted">
              Les filtres peuvent devoir être ajustés sur le site (motorisation exacte, finition).
              Une annonce vous plaît ? Collez-la dans CheckCar puis comparez.
            </p>
          </>
        )}
      </Card>

      <div className="relative" aria-disabled="true">
        <Card
          className="pointer-events-none select-none space-y-3 opacity-60 blur-[1.5px]"
          aria-hidden
        >
          <h2 className="flex items-center gap-2 text-lg font-semibold line-through decoration-2">
            <Sparkles className="size-5" aria-hidden /> Recherche automatique par l’IA
          </h2>
          <p className="text-sm line-through">
            L’IA trouve pour vous les véhicules équivalents moins chers et les classe.
          </p>
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 rounded-md bg-bg-elevated" />
            ))}
          </div>
        </Card>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
          <Badge tone="neutral">
            <Lock className="size-3" aria-hidden /> Bientôt
          </Badge>
          <p className="max-w-xs text-sm font-medium">
            Recherche automatique : prévue plus tard, via des partenariats officiels avec les sites
            d’annonces.
          </p>
        </div>
      </div>
    </div>
  );
}
