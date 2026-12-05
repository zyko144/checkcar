import { LinkButton } from '@/components/ui/button';
import { Logo } from '@/components/logo';

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <Logo className="mb-10 justify-center text-xl" />
        <p className="font-mono text-sm text-primary">404</p>
        <h1 className="mt-2 text-3xl font-semibold">Page introuvable</h1>
        <p className="mt-2 text-muted">Cette page n’existe pas ou a été déplacée.</p>
        <div className="mt-8 flex justify-center gap-3">
          <LinkButton href="/">Accueil</LinkButton>
          <LinkButton href="/dashboard" variant="secondary">
            Mon espace
          </LinkButton>
        </div>
      </div>
    </main>
  );
}
