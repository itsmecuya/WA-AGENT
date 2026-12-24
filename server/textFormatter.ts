export type TextTransformAction =
  | 'UPPER'
  | 'LOWER'
  | 'TITLE'
  | 'NORMALIZE_SPACE'
  | 'BULLETS'
  | 'NUMBERED';

export interface TextMetricsSummary {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  estimatedReadMinutes: number;
  readingTimeLabel: string;
}

export function analyzeTextMetrics(text: string): TextMetricsSummary {
  const safe = String(text ?? '');
  const trimmed = safe.trim();
  const characters = safe.length;
  const charactersNoSpaces = safe.replace(/\s+/g, '').length;
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const sentences = trimmed
    ? trimmed
        .split(/[.!?]+/)
        .map((s) => s.trim())
        .filter(Boolean).length
    : 0;
  const paragraphs = trimmed
    ? trimmed
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;
  const estimatedReadMinutes = words > 0 ? Math.max(1, Math.ceil(words / 200)) : 0;
  const readingTimeLabel = words === 0 ? '0 dtk' : words < 100 ? '< 1 mnt' : `${estimatedReadMinutes} mnt`;
  return {
    characters,
    charactersNoSpaces,
    words,
    sentences,
    paragraphs,
    estimatedReadMinutes,
    readingTimeLabel,
  };
}

export function transformTextUtility(text: string, action: TextTransformAction): string {
  const safe = String(text ?? '');
  switch (action) {
    case 'UPPER':
      return safe.toUpperCase();
    case 'LOWER':
      return safe.toLowerCase();
    case 'TITLE':
      return safe
        .toLowerCase()
        .replace(/(^|[\s\-_/(\[])([a-z\u00c0-\u024f])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
    case 'NORMALIZE_SPACE':
      return safe
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    case 'BULLETS':
      return safe
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => (line.startsWith('• ') ? line : `• ${line.replace(/^[-*•]\s*/, '')}`))
        .join('\n');
    case 'NUMBERED':
      return safe
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, i) => `${i + 1}. ${line.replace(/^\d+[.)]\s*/, '')}`)
        .join('\n');
  }
}
