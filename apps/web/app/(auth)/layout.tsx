import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl"
      />
      <main id="main" className="animate-in relative w-full max-w-md">
        <Link href="/" className="mb-8 flex justify-center">
          <Logo className="text-xl" />
        </Link>
        <div className="rounded-xl border border-border bg-surface/80 p-6 shadow-2xl backdrop-blur sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
