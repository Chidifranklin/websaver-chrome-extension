import { ExtensionConfig, ExtractedWebData, SimulatedPage } from './types';

function cleanDomain(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return 'website';
  }
}

function cleanTitle(rawTitle: string, siteName: string): string {
  const trimmed = (rawTitle || '').trim();
  if (!trimmed) return siteName || 'Untitled Page';
  return trimmed.replace(/\s+/g, ' ');
}

function inferCategory(
  page: SimulatedPage,
  config: ExtensionConfig
): { category: string; matchedRule: string } {
  const haystack = `${page.url} ${page.title} ${page.siteName} ${page.metaDescription} ${page.ogType}`.toLowerCase();

  for (const rule of config.categoryRules) {
    const tokens = rule.keywords
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    for (const token of tokens) {
      if (haystack.includes(token)) {
        return { category: rule.category, matchedRule: `Matched "${token}"` };
      }
    }
  }

  return {
    category: config.defaultCategory || 'Reference',
    matchedRule: 'Default fallback category',
  };
}

function inferGoal(
  page: SimulatedPage,
  domain: string,
  category: string,
  config: ExtensionConfig
): { goal: string; source: string } {
  const selected = (page.selectedText || '').trim();
  if (selected.length > 4) {
    const snippet = selected.length > 110 ? `${selected.slice(0, 107)}...` : selected;
    return {
      goal: `Reviewing "${snippet}" on ${page.siteName || domain}`,
      source: 'Highlighted page selection',
    };
  }

  const topic = (page.h1 || page.title || domain).trim();
  const shortTopic = topic.length > 85 ? `${topic.slice(0, 82)}...` : topic;

  const lowerUrl = page.url.toLowerCase();
  if (lowerUrl.includes('youtube.com/watch') || lowerUrl.includes('vimeo.com')) {
    return {
      goal: `Watching "${shortTopic}" on ${page.siteName || domain}`,
      source: 'Video URL heuristic',
    };
  }
  if (lowerUrl.includes('github.com/') && page.h1) {
    return {
      goal: `Exploring repository ${shortTopic} on GitHub`,
      source: 'Repository URL heuristic',
    };
  }
  if (lowerUrl.includes('/docs/') || lowerUrl.includes('developer.mozilla.org') || lowerUrl.includes('help.')) {
    return {
      goal: `Reading documentation for ${shortTopic} on ${page.siteName || domain}`,
      source: 'Documentation path heuristic',
    };
  }

  const template = config.goalTemplate?.trim() || 'Researching {{topic}} on {{domain}}';
  const rendered = template
    .replace(/\{\{topic\}\}/gi, shortTopic)
    .replace(/\{\{title\}\}/gi, cleanTitle(page.title, page.siteName))
    .replace(/\{\{domain\}\}/gi, page.siteName || domain)
    .replace(/\{\{category\}\}/gi, category);

  return {
    goal: rendered,
    source: 'Goal template + page heading',
  };
}

export function runSimulatedExtraction(
  page: SimulatedPage,
  config: ExtensionConfig
): ExtractedWebData {
  const domain = cleanDomain(page.url);
  const title = cleanTitle(page.title, page.siteName);

  let description = (page.metaDescription || '').trim();
  let descriptionSource = 'meta[name="description"] / og:description';
  if (!description) {
    description = (page.bodySnippet || '').trim().slice(0, 240);
    descriptionSource = 'First meaningful paragraph fallback';
  }
  if (!description) {
    description = `Saved page from ${domain}: ${title}`;
    descriptionSource = 'Generated fallback from title';
  }

  const { category, matchedRule } = inferCategory(page, config);
  const { goal, source: goalSource } = inferGoal(page, domain, category, config);

  return {
    url: page.url.trim(),
    title,
    category,
    description,
    goal,
    sourceSignals: {
      domain,
      matchedRule,
      descriptionSource,
      goalSource,
    },
  };
}
