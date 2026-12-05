/**
 * Rapport PDF imprimable (phase 7). Généré à la demande à partir des données lisibles par l'appelant (RLS),
 * jamais stocké. Distingue saisie / document / IA / observations de visite, et affiche les inconnus.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import {
  CASE_FIELDS,
  CASE_FIELD_LABEL,
  CHECK_STATUS_LABEL,
  DOCUMENT_TYPE_LABEL,
  PROVENANCE_LABEL,
  SEVERITY_LABEL,
  VISIT_STATUS_LABEL,
  formatCaseValue,
  needsProfessionalAdvice,
  visitProgress,
  visitSteps,
  type AnalysisReport,
  type CaseValues,
  type DocumentType,
  type Provenance,
  type Severity,
  type VisitItemStatus,
} from '@checkcar/domain';

export type ReportData = {
  title: string;
  generatedAt: Date;
  values: CaseValues;
  provenance: Partial<Record<(typeof CASE_FIELDS)[number], Provenance>>;
  documents: { document_type: DocumentType; file_name: string; document_date: string | null }[];
  watchPoints: {
    title: string;
    severity: Severity;
    match: 'specific' | 'general';
    sources: { publisher: string; url: string }[];
  }[];
  analysis: AnalysisReport | null;
  /** Sections masquées (rapport partagé) : affichées « non partagée », jamais comme inconnues. */
  hidden?: ('vehicle' | 'documents' | 'analysis' | 'visit')[];
  visit: {
    started_at: string;
    completed_at: string | null;
    items: {
      item_key: string;
      step: string;
      label: string;
      status: VisitItemStatus;
      note: string | null;
      updated_at: string | null;
    }[];
  } | null;
};

// Polices standard = encodage WinAnsi : on remplace ce qu'il ne sait pas écrire.
const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export function pdfSafe(s: string) {
  return s
    .replace(/[   ]/g, ' ')
    .replace(/[≠]/g, '!=')
    .replace(/[^\n\x20-\x7e\xa0-\xff]/gu, (c) => (WIN_ANSI_EXTRA.includes(c) ? c : '?'));
}

const fmtDate = (d: string | Date | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' }) : '—';

class Writer {
  page!: PDFPage;
  y = 0;
  readonly margin = 50;
  readonly width = 595.28;
  readonly height = 841.89;
  constructor(
    private doc: PDFDocument,
    private font: PDFFont,
    private bold: PDFFont,
  ) {
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage([this.width, this.height]);
    this.y = this.height - this.margin;
  }
  private ensure(h: number) {
    if (this.y - h < this.margin + 20) this.newPage();
  }
  private wrap(text: string, size: number, font: PDFFont, max: number) {
    const lines: string[] = [];
    for (const para of pdfSafe(text).split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) > max && line) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
  text(
    t: string,
    o: {
      size?: number;
      bold?: boolean;
      color?: [number, number, number];
      indent?: number;
      gap?: number;
    } = {},
  ) {
    const size = o.size ?? 10;
    const font = o.bold ? this.bold : this.font;
    const x = this.margin + (o.indent ?? 0);
    for (const line of this.wrap(t, size, font, this.width - x - this.margin)) {
      this.ensure(size + 4);
      this.page.drawText(line, {
        x,
        y: this.y - size,
        size,
        font,
        color: rgb(...(o.color ?? [0.1, 0.12, 0.16])),
      });
      this.y -= size + 4;
    }
    this.y -= o.gap ?? 2;
  }
  heading(t: string) {
    this.ensure(40);
    this.y -= 10;
    this.text(t, { size: 13, bold: true, gap: 2 });
    this.page.drawLine({
      start: { x: this.margin, y: this.y },
      end: { x: this.width - this.margin, y: this.y },
      thickness: 0.5,
      color: rgb(0.75, 0.78, 0.82),
    });
    this.y -= 8;
  }
  bullet(t: string, o: { color?: [number, number, number] } = {}) {
    this.text(`• ${t}`, { indent: 8, color: o.color });
  }
}

const MUTED: [number, number, number] = [0.4, 0.44, 0.5];
const DANGER: [number, number, number] = [0.7, 0.15, 0.15];

export async function buildCaseReportPdf(d: ReportData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(`CheckCar — ${d.title}`));
  doc.setProducer('CheckCar');
  doc.setCreationDate(d.generatedAt);
  const w = new Writer(
    doc,
    await doc.embedFont(StandardFonts.Helvetica),
    await doc.embedFont(StandardFonts.HelveticaBold),
  );

  w.text('CheckCar — Rapport de dossier véhicule', { size: 9, color: MUTED });
  w.text(d.title, { size: 20, bold: true, gap: 4 });
  w.text(`Généré le ${d.generatedAt.toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}`, {
    color: MUTED,
    gap: 8,
  });
  w.text(
    'Ce rapport rassemble les informations fournies, les documents ajoutés et les observations de visite. Il ne certifie pas l’état mécanique du véhicule et ne remplace ni un contrôle technique ni une expertise.',
    { size: 9, color: MUTED },
  );

  // Informations : confirmées (document), déclarées, inconnues
  const filled = CASE_FIELDS.filter((f) => d.provenance[f] && d.provenance[f] !== 'unknown');
  const unknown = CASE_FIELDS.filter((f) => !filled.includes(f));
  const hidden = new Set(d.hidden ?? []);
  const notShared = (title: string) => {
    w.heading(title);
    w.text('Section non partagée par l’auteur du rapport.', { color: MUTED });
  };
  if (hidden.has('vehicle')) notShared('Informations du véhicule');
  else {
    w.heading('Informations du véhicule');
    if (!filled.length) w.text('Aucune information renseignée.', { color: MUTED });
    for (const f of filled)
      w.text(
        `${CASE_FIELD_LABEL[f]} : ${formatCaseValue(f, d.values[f])}   [${PROVENANCE_LABEL[d.provenance[f]!]}]`,
      );
    w.text(
      'Une information « saisie » ou « déduction IA » n’est pas confirmée tant qu’un document ne l’appuie pas.',
      { size: 8, color: MUTED },
    );

    w.heading('Données inconnues');
    w.text(unknown.length ? unknown.map((f) => CASE_FIELD_LABEL[f]).join(', ') : 'Aucune.', {
      color: unknown.length ? undefined : MUTED,
    });
    w.text('Une donnée inconnue n’est jamais considérée comme positive.', {
      size: 8,
      color: MUTED,
    });
  }

  if (hidden.has('documents')) notShared('Documents fournis');
  else {
    w.heading('Documents fournis');
    if (!d.documents.length)
      w.text(
        'Aucun document fourni (contrôle technique, factures, HistoVec partagé par le vendeur…).',
        { color: MUTED },
      );
    for (const doc of d.documents)
      w.bullet(
        `${DOCUMENT_TYPE_LABEL[doc.document_type]} — ${doc.file_name}${doc.document_date ? ` (${fmtDate(doc.document_date)})` : ''}`,
      );
    if (d.documents.length)
      w.text(
        'Documents fournis par l’utilisateur : non vérifiés par CheckCar auprès d’une source officielle.',
        { size: 8, color: MUTED },
      );
  }

  if (!hidden.has('analysis')) {
    w.heading('Points de vigilance documentés');
    if (!d.watchPoints.length)
      w.text(
        'Aucune fiche publiée ne couvre ce véhicule : information insuffisante, pas un gage de fiabilité.',
        { color: MUTED },
      );
    for (const k of d.watchPoints) {
      w.text(
        `${k.title} — gravité ${SEVERITY_LABEL[k.severity].toLowerCase()}${k.match === 'general' ? ' — concerne le modèle en général (version à confirmer)' : ''}`,
        { bold: true },
      );
      w.text(`Sources : ${k.sources.map((s) => `${s.publisher} (${s.url})`).join(' ; ')}`, {
        size: 8,
        color: MUTED,
        indent: 8,
      });
    }
  }
  if (hidden.has('analysis')) notShared('Analyse et points de vigilance');
  else if (d.analysis) {
    const a = d.analysis;
    w.heading(`Analyse du ${fmtDate(a.generated_at)}`);
    w.text(`${a.summary}${a.summary_origin === 'ai_inference' ? '   [Déduction IA]' : ''}`, {
      gap: 6,
    });
    for (const c of a.consistency_checks)
      w.bullet(
        `${c.label} — ${CHECK_STATUS_LABEL[c.status]}${c.origin === 'ai_inference' ? ' [Déduction IA]' : ''} : ${c.explanation}`,
        { color: c.status === 'inconsistent' ? DANGER : undefined },
      );
    if (a.questions_for_seller.length) {
      w.text('Questions à poser au vendeur', { bold: true, gap: 2 });
      a.questions_for_seller.forEach((q) => w.bullet(q));
    }
  }

  if (hidden.has('visit')) notShared('Observations de visite');
  else {
    w.heading('Observations de visite (saisies par l’utilisateur)');
    if (!d.visit) w.text('Aucune visite enregistrée.', { color: MUTED });
    else {
      const p = visitProgress(d.visit.items);
      w.text(
        `Visite du ${fmtDate(d.visit.started_at)}${d.visit.completed_at ? `, terminée le ${fmtDate(d.visit.completed_at)}` : ' (en cours)'} — ${p.done}/${p.total} points vérifiés, ${p.issues} problème(s) signalé(s).`,
        { gap: 4 },
      );
      for (const step of visitSteps(d.visit.items)) {
        w.text(step, { bold: true, gap: 1 });
        for (const i of d.visit.items.filter((x) => x.step === step))
          w.bullet(
            `${i.label} — ${VISIT_STATUS_LABEL[i.status]}${i.note ? ` : ${i.note}` : ''}${i.updated_at ? ` (${fmtDate(i.updated_at)})` : ''}`,
            { color: i.status === 'issue_found' ? DANGER : undefined },
          );
      }
      if (needsProfessionalAdvice(d.visit.items))
        w.text(
          'Des problèmes ont été relevés sur des points importants : faites examiner le véhicule par un professionnel (garage, expert) avant de vous engager.',
          { bold: true, color: DANGER },
        );
    }
  }

  w.heading('Avertissements');
  [
    'CheckCar ne certifie pas l’état mécanique du véhicule et n’attribue pas de note globale.',
    'La checklist de visite n’est pas un contrôle technique réglementaire.',
    'Aucune estimation de prix : aucune source de marché autorisée n’est configurée.',
    ...(d.analysis?.limitations ?? []),
  ].forEach((t) => w.bullet(t));

  return doc.save();
}
