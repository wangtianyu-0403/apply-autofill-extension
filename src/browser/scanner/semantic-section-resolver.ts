export interface SemanticSection {
  root: HTMLElement;
  title: string;
  recordContainers: HTMLElement[];
}

export interface SemanticSectionQuery {
  titles: string[];
  recordSelector: string;
  addButtonTexts?: string[];
}

function normalizedText(element: Element): string { return (element.textContent ?? '').replace(/\s+/gu, ' ').trim(); }

export function findSemanticSection(documentRoot: ParentNode, query: SemanticSectionQuery): SemanticSection | undefined {
  const titles = new Set(query.titles);
  const titleNodes = Array.from(documentRoot.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, div, span, legend')).filter((element) => titles.has(normalizedText(element)));
  for (const titleNode of titleNodes) {
    let candidate: HTMLElement | null = titleNode;
    for (let depth = 0; candidate && depth <= 8; depth++, candidate = candidate.parentElement) {
      const records = Array.from(candidate.querySelectorAll<HTMLElement>(query.recordSelector));
      if (!candidate.contains(titleNode) || records.length === 0) continue;
      return { root: candidate, title: normalizedText(titleNode), recordContainers: records };
    }
  }
  return undefined;
}
