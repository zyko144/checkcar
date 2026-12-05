import { describe, expect, it } from 'vitest';
import { colors, contrastRatio, toCssVars } from './index';

describe('design tokens', () => {
  it.each([
    ['text / bg', colors.text, colors.bg],
    ['text / surface', colors.text, colors.surface],
    ['textMuted / surface', colors.textMuted, colors.surface],
    ['textMuted / bg', colors.textMuted, colors.bg],
    ['onAction / action', colors.onAction, colors.action],
    ['onAction / actionHover', colors.onAction, colors.actionHover],
    ['primaryLight / bg', colors.primaryLight, colors.bg],
    ['success / surface', colors.success, colors.surface],
    ['warning / surface', colors.warning, colors.surface],
    ['danger / surface', colors.danger, colors.surface],
  ])('contraste AA (≥ 4.5) : %s', (_l, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('génère les variables CSS', () => {
    const css = toCssVars();
    expect(css).toContain(`--cc-bg:${colors.bg};`);
    expect(css).toContain('--cc-primary:#2F80FF;');
    expect(css).toContain('--cc-text-muted:#9AA8BA;');
  });
});
