const HTML_ENTITIES: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&colon;': ':' };

export function normalizeText(input: string): string {
  let value = input.replace(/&(?:nbsp|amp|colon);/gi, (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity);
  value = value.normalize('NFKC');
  value = value.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  value = value.replace(/[_-]+/g, ' ');
  value = value.toLowerCase().replace(/e[\s-]?mail/g, 'email');
  value = value.replace(/[：:*＊()（）[\]【】]/g, ' ');
  return value.replace(/\s+/g, ' ').trim();
}
