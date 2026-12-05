'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Upload } from 'lucide-react';
import { importCases } from '@checkcar/api-client';
import { caseTitle } from '@checkcar/domain';
import { CSV_MAX_ROWS, CSV_TEMPLATE, parseCaseCsv, type CsvParseResult } from '@checkcar/schemas';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '../ui/button';
import { Card } from '../ui/display';
import { useToast } from '../ui/toast';

export function CsvImport({ orgId }: { orgId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [file, setFile] = useState<string>('');
  const [res, setRes] = useState<CsvParseResult | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [report, setReport] = useState<{
    imported: number;
    failed: { line: number; code: string }[];
  } | null>(null);

  async function onFile(f: File | undefined) {
    setReport(null);
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return toast('Fichier trop lourd (2 Mo maximum).', 'danger');
    setFile(f.name);
    setRes(parseCaseCsv(await f.text()));
  }

  async function run() {
    const sb = getBrowserSupabase();
    if (!sb || !res?.rows.length) return;
    setProgress(0);
    const r = await importCases(sb, orgId, res.rows, `csv:${file.slice(0, 100)}`, setProgress);
    setReport(r);
    setProgress(null);
    setRes(null);
    toast(`${r.imported} véhicule(s) importé(s)`, r.failed.length ? 'warning' : 'success');
    router.refresh();
  }

  const template = `data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + CSV_TEMPLATE)}`;
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <a
          href={template}
          download="checkcar-modele-import.csv"
          className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm hover:border-primary/60"
        >
          <Download className="size-4" aria-hidden /> Télécharger le modèle
        </a>
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-action px-4 text-sm font-medium text-on-action hover:bg-action-hover">
          <Upload className="size-4" aria-hidden /> Choisir un fichier CSV
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
      </div>
      <p className="text-xs text-muted">
        Séparateur « ; » ou « , », {CSV_MAX_ROWS} lignes maximum. Les véhicules sont créés en
        brouillon ; rien n’est deviné ni complété automatiquement.
      </p>

      {res && (
        <div className="space-y-3">
          <p className="font-medium">
            {file} : {res.rows.length} ligne(s) valide(s), {res.errors.length} erreur(s)
          </p>
          {res.unknownColumns.length > 0 && (
            <p className="text-sm text-warning">
              Colonnes ignorées : {res.unknownColumns.join(', ')}
            </p>
          )}
          {res.errors.length > 0 && (
            <ul className="max-h-48 overflow-auto rounded-md border border-danger/40 p-3 text-sm">
              {res.errors.map((e) => (
                <li key={e.line}>
                  Ligne {e.line} : {e.message}
                </li>
              ))}
            </ul>
          )}
          {res.rows.length > 0 && (
            <>
              <ul className="max-h-48 overflow-auto rounded-md border border-border p-3 text-sm">
                {res.rows.slice(0, 50).map((r) => (
                  <li key={r.line}>
                    Ligne {r.line} : {caseTitle(r.values)}
                    {r.values.price_eur != null &&
                      ` · ${r.values.price_eur.toLocaleString('fr-FR')} €`}
                  </li>
                ))}
                {res.rows.length > 50 && (
                  <li className="text-muted">… et {res.rows.length - 50} autre(s)</li>
                )}
              </ul>
              <Button onClick={run} loading={progress !== null}>
                {progress !== null
                  ? `Import… ${progress}/${res.rows.length}`
                  : `Importer ${res.rows.length} véhicule(s)`}
              </Button>
            </>
          )}
        </div>
      )}
      {report && (
        <div className="rounded-md border border-border p-3 text-sm">
          <p>{report.imported} véhicule(s) importé(s).</p>
          {report.failed.map((f) => (
            <p key={f.line} className="text-danger">
              Ligne {f.line} : refusée ({f.code})
            </p>
          ))}
        </div>
      )}
    </Card>
  );
}
