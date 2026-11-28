export interface CategoryRule {
  id: string;
  category: string;
  keywords: string;
}

export interface SelectorOverrides {
  url: string;
  title: string;
  category: string;
  description: string;
  goal: string;
  submitButton: string;
}

export interface ExtensionConfig {
  targetUrl: string;
  autoCloseTab: boolean;
  autoCloseDelayMs: number;
  showInPageToast: boolean;
  defaultCategory: string;
  goalTemplate: string;
  categoryRules: CategoryRule[];
  selectorOverrides: SelectorOverrides;
}

export interface SimulatedPage {
  id: string;
  label: string;
  url: string;
  title: string;
  siteName: string;
  metaDescription: string;
  ogType: string;
  h1: string;
  bodySnippet: string;
  selectedText: string;
}

export interface ExtractedWebData {
  url: string;
  title: string;
  category: string;
  description: string;
  goal: string;
  sourceSignals: {
    domain: string;
    matchedRule: string;
    descriptionSource: string;
    goalSource: string;
  };
}

export interface SavedWebEntry {
  id: string;
  url: string;
  title: string;
  category: string;
  description: string;
  goal: string;
  savedAt: string;
  durationMs: number;
}

export interface GeneratedExtensionFile {
  path: string;
  language: 'json' | 'javascript' | 'html' | 'css' | 'markdown';
  description: string;
  content: string;
}

export const DEFAULT_CATEGORY_RULES: CategoryRule[] = [
  {
    id: 'dev',
    category: 'Development',
    keywords:
      'github.com, gitlab.com, stackoverflow.com, developer.mozilla.org, mdn, npmjs.com, vercel.com, docs., localhost, react.dev, typescriptlang.org, dev.to',
  },
  {
    id: 'ai',
    category: 'AI & Research',
    keywords:
      'ai.studio, huggingface.co, arxiv.org, openai.com, deepmind, scholar.google.com, kaggle.com, anthropic.com, machine learning, llm',
  },
  {
    id: 'design',
    category: 'Design',
    keywords:
      'figma.com, dribbble.com, behance.net, awwwards.com, fonts.google.com, tailwindcss.com, framer.com, ui design, typography',
  },
  {
    id: 'video',
    category: 'Video & Media',
    keywords: 'youtube.com, youtu.be, vimeo.com, twitch.tv, spotify.com, netflix.com, podcast',
  },
  {
    id: 'news',
    category: 'News & Articles',
    keywords:
      'medium.com, substack.com, techcrunch.com, theverge.com, news.ycombinator.com, nytimes.com, reuters.com, wired.com, blog',
  },
  {
    id: 'productivity',
    category: 'Productivity & Tools',
    keywords:
      'notion.so, linear.app, trello.com, slack.com, docs.google.com, calendar.google.com, airtable.com, miro.com',
  },
  {
    id: 'education',
    category: 'Education',
    keywords: 'wikipedia.org, coursera.org, udemy.com, khanacademy.org, edx.org, tutorial, course',
  },
  {
    id: 'shopping',
    category: 'Shopping',
    keywords: 'amazon., ebay.com, etsy.com, bestbuy.com, shopify.com, /product/, /dp/',
  },
  {
    id: 'finance',
    category: 'Finance',
    keywords: 'stripe.com, bloomberg.com, finance.yahoo.com, coinbase.com, tradingview.com',
  },
  {
    id: 'social',
    category: 'Social',
    keywords: 'x.com, twitter.com, linkedin.com, reddit.com, instagram.com, threads.net',
  },
];

export const DEFAULT_CONFIG: ExtensionConfig = {
  targetUrl: 'https://websaver.ai.studio',
  autoCloseTab: true,
  autoCloseDelayMs: 2500,
  showInPageToast: true,
  defaultCategory: 'Reference',
  goalTemplate: 'Researching {{topic}} on {{domain}}',
  categoryRules: DEFAULT_CATEGORY_RULES,
  selectorOverrides: {
    url: '',
    title: '',
    category: '',
    description: '',
    goal: '',
    submitButton: '',
  },
};

export const PRESET_PAGES: SimulatedPage[] = [
  {
    id: 'mdn-fetch',
    label: 'MDN Web Docs — Fetch API',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch',
    title: 'Using the Fetch API - Web APIs | MDN',
    siteName: 'MDN Web Docs',
    metaDescription:
      'The Fetch API provides a JavaScript interface for making HTTP requests and processing the responses across modern web browsers.',
    ogType: 'article',
    h1: 'Using the Fetch API',
    bodySnippet:
      'Fetch provides a generic definition of Request and Response objects so they can be used wherever they are needed in the future.',
    selectedText: '',
  },
  {
    id: 'figma-autolayout',
    label: 'Figma — Auto Layout Guide',
    url: 'https://help.figma.com/hc/en-us/articles/5731482952599-Using-auto-layout',
    title: 'Guide to auto layout in Figma – Figma Learn',
    siteName: 'Figma',
    metaDescription:
      'Auto layout is a property you can add to frames and components. It lets you create designs that grow to fill or shrink to fit, and reflow as their contents change.',
    ogType: 'article',
    h1: 'Guide to auto layout',
    bodySnippet:
      'Add auto layout to a frame to create dynamic buttons, responsive cards, and structured lists that adapt automatically.',
    selectedText: 'create designs that grow to fill or shrink to fit',
  },
  {
    id: 'arxiv-transformers',
    label: 'arXiv — Attention Is All You Need',
    url: 'https://arxiv.org/abs/1706.03762',
    title: '[1706.03762] Attention Is All You Need',
    siteName: 'arXiv',
    metaDescription:
      'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms.',
    ogType: 'article',
    h1: 'Attention Is All You Need',
    bodySnippet:
      'Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable.',
    selectedText: '',
  },
  {
    id: 'youtube-sysdesign',
    label: 'YouTube — Distributed Caching Architecture',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'Distributed Caching Patterns in Production - YouTube',
    siteName: 'YouTube',
    metaDescription:
      'A practical breakdown of write-through, write-back, and cache-aside strategies for high-throughput web backends.',
    ogType: 'video.other',
    h1: 'Distributed Caching Patterns in Production',
    bodySnippet:
      'Learn how engineering teams eliminate thundering herd issues using request coalescing and jittered TTL expiration.',
    selectedText: '',
  },
  {
    id: 'github-react',
    label: 'GitHub — facebook/react',
    url: 'https://github.com/facebook/react',
    title: 'GitHub - facebook/react: The library for web and native user interfaces.',
    siteName: 'GitHub',
    metaDescription:
      'The library for web and native user interfaces. Contribute to facebook/react development by creating an account on GitHub.',
    ogType: 'object',
    h1: 'facebook / react',
    bodySnippet:
      'React is a JavaScript library for building user interfaces declaratively with composable components.',
    selectedText: '',
  },
];
