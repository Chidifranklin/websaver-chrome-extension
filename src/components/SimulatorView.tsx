import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ExtensionConfig,
  ExtractedWebData,
  PRESET_PAGES,
  SavedWebEntry,
  SimulatedPage,
} from '../extension/types';
import { runSimulatedExtraction } from '../extension/extractor';

interface SimulatorViewProps {
  config: ExtensionConfig;
  savedEntries: SavedWebEntry[];
  onSaveEntry: (entry: SavedWebEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearEntries: () => void;
}

type RunStage =
  | 'idle'
  | 'extracting'
  | 'opening_bg'
  | 'filling_url'
  | 'filling_title'
  | 'filling_category'
  | 'filling_description'
  | 'filling_goal'
  | 'clicking_save'
  | 'closing_bg'
  | 'done';

const STAGE_LABELS: Record<RunStage, string> = {
  idle: 'Ready — click the WebSaver icon in the browser toolbar',
  extracting: 'Extracting URL, title, and metadata from active tab',
  opening_bg: 'Opening https://websaver.ai.studio silently in background tab',
  filling_url: 'Autofilling "Web link URL"',
  filling_title: 'Autofilling "Website Name/title"',
  filling_category: 'Autofilling "Category"',
  filling_description: 'Autofilling "Website Description"',
  filling_goal: 'Autofilling "What I was doing/ my goal"',
  clicking_save: 'Clicking "Save website link"',
  closing_bg: 'Closing background tab cleanly',
  done: 'Saved seamlessly in the background',
};

const CATEGORY_OPTIONS = [
  'Development',
  'AI & Research',
  'Design',
  'Video & Media',
  'News & Articles',
  'Productivity & Tools',
  'Education',
  'Shopping',
  'Finance',
  'Social',
  'Reference',
];

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  config,
  savedEntries,
  onSaveEntry,
  onDeleteEntry,
  onClearEntries,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRESET_PAGES[0].id);
  const [customMode, setCustomMode] = useState<boolean>(false);
  const [activePage, setActivePage] = useState<SimulatedPage>(PRESET_PAGES[0]);

  const [stage, setStage] = useState<RunStage>('idle');
  const [badgeState, setBadgeState] = useState<'none' | 'loading' | 'success'>('none');
  const [bgTabOpen, setBgTabOpen] = useState<boolean>(false);
  const [toastData, setToastData] = useState<{ title: string; category: string } | null>(null);
  const [lastExtracted, setLastExtracted] = useState<ExtractedWebData | null>(null);

  // Live form state inside the simulated background https://websaver.ai.studio tab
  const [formValues, setFormValues] = useState({
    url: '',
    title: '',
    category: '',
    description: '',
    goal: '',
  });
  const [saveBtnPressed, setSaveBtnPressed] = useState<boolean>(false);

  // Saved table filtering
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const handleSelectPreset = (id: string) => {
    clearTimers();
    setStage('idle');
    setBadgeState('none');
    setSaveBtnPressed(false);
    setToastData(null);

    if (id === 'custom') {
      setCustomMode(true);
      setSelectedPresetId('custom');
      return;
    }

    const found = PRESET_PAGES.find((p) => p.id === id);
    if (found) {
      setCustomMode(false);
      setSelectedPresetId(found.id);
      setActivePage({ ...found });
    }
  };

  const handleTriggerExtensionClick = () => {
    if (stage !== 'idle' && stage !== 'done') return;

    clearTimers();
    const startedAt = performance.now();
    const extracted = runSimulatedExtraction(activePage, config);
    setLastExtracted(extracted);

    setFormValues({ url: '', title: '', category: '', description: '', goal: '' });
    setSaveBtnPressed(false);
    setToastData(null);
    setBadgeState('loading');
    setStage('extracting');

    schedule(() => {
      setBgTabOpen(true);
      setStage('opening_bg');
    }, 320);

    schedule(() => {
      setStage('filling_url');
      setFormValues((prev) => ({ ...prev, url: extracted.url }));
    }, 680);

    schedule(() => {
      setStage('filling_title');
      setFormValues((prev) => ({ ...prev, title: extracted.title }));
    }, 960);

    schedule(() => {
      setStage('filling_category');
      setFormValues((prev) => ({ ...prev, category: extracted.category }));
    }, 1220);

    schedule(() => {
      setStage('filling_description');
      setFormValues((prev) => ({ ...prev, description: extracted.description }));
    }, 1480);

    schedule(() => {
      setStage('filling_goal');
      setFormValues((prev) => ({ ...prev, goal: extracted.goal }));
    }, 1740);

    schedule(() => {
      setStage('clicking_save');
      setSaveBtnPressed(true);
    }, 2040);

    schedule(() => {
      setSaveBtnPressed(false);
      const durationMs = Math.round(performance.now() - startedAt);
      const newEntry: SavedWebEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: extracted.url,
        title: extracted.title,
        category: extracted.category,
        description: extracted.description,
        goal: extracted.goal,
        savedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        durationMs,
      };
      onSaveEntry(newEntry);
      setBadgeState('success');
      if (config.showInPageToast) {
        setToastData({ title: extracted.title, category: extracted.category });
      }
      if (config.autoCloseTab) {
        setStage('closing_bg');
      } else {
        setStage('done');
      }
    }, 2420);

    if (config.autoCloseTab) {
      schedule(() => {
        setBgTabOpen(false);
        setStage('done');
      }, 3100);
    }

    schedule(() => {
      setBadgeState('none');
      setToastData(null);
    }, 5600);
  };

  const handleResetSimulator = () => {
    clearTimers();
    setStage('idle');
    setBadgeState('none');
    setBgTabOpen(false);
    setSaveBtnPressed(false);
    setToastData(null);
    setFormValues({ url: '', title: '', category: '', description: '', goal: '' });
  };

  const isRunning = stage !== 'idle' && stage !== 'done';

  const availableCategories = useMemo(() => {
    const set = new Set<string>(['All']);
    savedEntries.forEach((e) => set.add(e.category));
    return Array.from(set);
  }, [savedEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedEntries.filter((entry) => {
      const matchesCat = categoryFilter === 'All' || entry.category === categoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.url.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.goal.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [savedEntries, searchQuery, categoryFilter]);

  return (
    <div className="space-y-8">
      {/* Intro & Page Selector Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Interactive Extension Simulator
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Click the WebSaver toolbar icon inside the simulated Chrome bar below to test active-tab
            metadata extraction, silent background autofill on{' '}
            <span className="font-mono text-xs text-slate-800">{config.targetUrl}</span>, and
            automated saving.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="preset-select" className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Active webpage
          </label>
          <select
            id="preset-select"
            value={selectedPresetId}
            onChange={(e) => handleSelectPreset(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {PRESET_PAGES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <option value="custom">Custom webpage metadata...</option>
          </select>
          {stage !== 'idle' && (
            <button
              type="button"
              onClick={handleResetSimulator}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Simulated Chrome Browser Frame */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {/* Browser Tab Strip */}
        <div className="flex items-center justify-between gap-4 bg-slate-100 px-4 pt-2.5 border-b border-slate-200">
          <div className="flex items-end gap-1.5 min-w-0 overflow-x-auto">
            {/* Active User Tab */}
            <div className="flex items-center gap-2 rounded-t-lg bg-white px-3.5 py-2 text-xs font-medium text-slate-900 border-t border-x border-slate-200 -mb-px max-w-[260px]">
              <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">{activePage.title || 'Active Tab'}</span>
            </div>

            {/* Silent Background Tab Indicator */}
            {bgTabOpen && (
              <div className="flex items-center gap-2 rounded-t-lg bg-slate-200/75 px-3 py-2 text-xs text-slate-600 border-t border-x border-slate-200/80 max-w-[240px]">
                <Loader2 className="w-3 h-3 text-blue-600 animate-spin shrink-0" />
                <span className="truncate font-mono text-[11px]">
                  Background · websaver.ai.studio
                </span>
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-2 pb-2 text-xs text-slate-500 whitespace-nowrap shrink-0">
            <span>{STAGE_LABELS[stage]}</span>
          </div>
        </div>

        {/* Browser Address Bar + Extension Toolbar Icon */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-2 flex-1 min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-mono truncate">{activePage.url}</span>
          </div>

          {/* Clickable Chrome Extension Action Icon */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleTriggerExtensionClick}
              disabled={isRunning}
              title="Click WebSaver extension icon to save active website in background"
              className={`relative inline-flex items-center gap-2 h-9 px-3.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                isRunning
                  ? 'bg-blue-50 text-blue-700 border border-blue-200 cursor-wait'
                  : 'bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98]'
              }`}
            >
              <BookmarkCheck className="w-4 h-4 shrink-0" />
              <span>{isRunning ? 'Saving in background...' : 'Click WebSaver Extension'}</span>

              {/* Chrome Action Badge Simulation */}
              {badgeState !== 'none' && (
                <span
                  aria-label={badgeState === 'success' ? 'Saved' : 'Working'}
                  className={`absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded text-[10px] font-bold flex items-center justify-center text-white shadow-sm ${
                    badgeState === 'success' ? 'bg-emerald-600' : 'bg-slate-900'
                  }`}
                >
                  {badgeState === 'success' ? '✓' : '...'}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Split Viewport: Active Webpage (Left) + Background WebSaver Tab (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left Panel: Active Webpage DOM & Metadata */}
          <div className="p-6 flex flex-col justify-between relative bg-white min-h-[460px]">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900">
                  Active Browser Tab
                </h2>
                <span className="text-xs text-slate-500">
                  User stays here undisturbed
                </span>
              </div>

              {customMode ? (
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Page URL
                    </label>
                    <input
                      type="url"
                      value={activePage.url}
                      onChange={(e) => setActivePage({ ...activePage, url: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Document Title (&lt;title&gt;)
                      </label>
                      <input
                        type="text"
                        value={activePage.title}
                        onChange={(e) => setActivePage({ ...activePage, title: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Site Name (og:site_name)
                      </label>
                      <input
                        type="text"
                        value={activePage.siteName}
                        onChange={(e) => setActivePage({ ...activePage, siteName: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Meta Description (meta[name=&quot;description&quot;])
                    </label>
                    <textarea
                      rows={3}
                      value={activePage.metaDescription}
                      onChange={(e) =>
                        setActivePage({ ...activePage, metaDescription: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Highlighted Text on Page (optional — enriches goal)
                    </label>
                    <input
                      type="text"
                      value={activePage.selectedText}
                      onChange={(e) =>
                        setActivePage({ ...activePage, selectedText: e.target.value })
                      }
                      placeholder="Select text to inject directly into goal"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      <span>{activePage.siteName}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>og:type {activePage.ogType}</span>
                    </div>
                    <h3 className="mt-1.5 text-lg font-semibold text-slate-900 leading-snug">
                      {activePage.h1}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      {activePage.metaDescription}
                    </p>
                  </div>

                  {activePage.selectedText && (
                    <div className="pt-3 border-t border-slate-100">
                      <div className="text-xs font-medium text-slate-500">
                        Active text selection detected
                      </div>
                      <p className="mt-1 text-sm text-slate-900 bg-blue-50/80 px-2.5 py-1.5 rounded">
                        &ldquo;{activePage.selectedText}&rdquo;
                      </p>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-medium text-slate-700">
                      Extracted Head Metadata Signals
                    </div>
                    <dl className="grid grid-cols-1 gap-1.5 text-xs">
                      <div className="flex gap-2">
                        <dt className="font-mono text-slate-400 w-28 shrink-0">&lt;title&gt;</dt>
                        <dd className="text-slate-700 truncate">{activePage.title}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-mono text-slate-400 w-28 shrink-0">meta:desc</dt>
                        <dd className="text-slate-700 line-clamp-2">{activePage.metaDescription}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="font-mono text-slate-400 w-28 shrink-0">location.href</dt>
                        <dd className="font-mono text-slate-700 truncate">{activePage.url}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}
            </div>

            {/* Extraction Signal Footer */}
            {lastExtracted && (
              <div className="mt-6 pt-3 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Category rule: {lastExtracted.sourceSignals.matchedRule}</span>
                <span aria-hidden="true">·</span>
                <span>Goal source: {lastExtracted.sourceSignals.goalSource}</span>
              </div>
            )}

            {/* Simulated Isolated Shadow-DOM In-Page Toast */}
            {toastData && (
              <div
                role="status"
                className="absolute bottom-4 right-4 max-w-xs rounded-lg bg-slate-900 text-white px-4 py-3 shadow-lg border border-slate-700 flex items-start gap-2.5"
              >
                <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-600 flex items-center justify-center shrink-0">
                  <Check className="w-2.5 h-2.5 text-white" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">Saved to WebSaver</div>
                  <div className="mt-0.5 text-[11px] text-slate-300 truncate">
                    {toastData.title} · {toastData.category}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Background Tab (https://websaver.ai.studio) */}
          <div className="p-6 bg-slate-50/70 flex flex-col justify-between min-h-[460px]">
            <div>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 truncate">
                    Background Tab Inspector
                  </h2>
                  <div className="text-xs font-mono text-slate-500 truncate">
                    {config.targetUrl}
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                  {bgTabOpen
                    ? 'active: false (silent)'
                    : stage === 'done'
                    ? 'Auto-closed after save'
                    : 'Idle'}
                </span>
              </div>

              {/* Simulated WebSaver Form with the exact 5 requested fields + button */}
              <form
                onSubmit={(e) => e.preventDefault()}
                className="mt-4 space-y-3"
              >
                <div>
                  <label className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>Web link URL</span>
                    {stage === 'filling_url' && (
                      <span className="text-blue-600 font-mono text-[11px]">Injecting...</span>
                    )}
                  </label>
                  <input
                    type="url"
                    readOnly
                    value={formValues.url}
                    placeholder="https://..."
                    className={`w-full rounded-lg border px-3 py-2 text-xs font-mono bg-white transition-colors ${
                      stage === 'filling_url'
                        ? 'border-blue-600 ring-2 ring-blue-600/20 text-slate-900'
                        : 'border-slate-200 text-slate-800'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                      <span>Website Name/title</span>
                      {stage === 'filling_title' && (
                        <span className="text-blue-600 font-mono text-[11px]">Injecting...</span>
                      )}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formValues.title}
                      placeholder="Website title"
                      className={`w-full rounded-lg border px-3 py-2 text-xs bg-white transition-colors ${
                        stage === 'filling_title'
                          ? 'border-blue-600 ring-2 ring-blue-600/20 text-slate-900'
                          : 'border-slate-200 text-slate-800'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                      <span>Category</span>
                      {stage === 'filling_category' && (
                        <span className="text-blue-600 font-mono text-[11px]">Selecting...</span>
                      )}
                    </label>
                    <select
                      disabled
                      value={formValues.category}
                      className={`w-full rounded-lg border px-3 py-2 text-xs bg-white transition-colors ${
                        stage === 'filling_category'
                          ? 'border-blue-600 ring-2 ring-blue-600/20 text-slate-900'
                          : 'border-slate-200 text-slate-800'
                      }`}
                    >
                      <option value="">Select category</option>
                      {Array.from(new Set([...CATEGORY_OPTIONS, formValues.category].filter(Boolean))).map(
                        (cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>Website Description</span>
                    {stage === 'filling_description' && (
                      <span className="text-blue-600 font-mono text-[11px]">Injecting...</span>
                    )}
                  </label>
                  <textarea
                    rows={2}
                    readOnly
                    value={formValues.description}
                    placeholder="Extracted meta description"
                    className={`w-full rounded-lg border px-3 py-2 text-xs bg-white transition-colors resize-none ${
                      stage === 'filling_description'
                        ? 'border-blue-600 ring-2 ring-blue-600/20 text-slate-900'
                        : 'border-slate-200 text-slate-800'
                    }`}
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>What I was doing/ my goal</span>
                    {stage === 'filling_goal' && (
                      <span className="text-blue-600 font-mono text-[11px]">Injecting...</span>
                    )}
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formValues.goal}
                    placeholder="Inferred reading or research goal"
                    className={`w-full rounded-lg border px-3 py-2 text-xs bg-white transition-colors ${
                      stage === 'filling_goal'
                        ? 'border-blue-600 ring-2 ring-blue-600/20 text-slate-900'
                        : 'border-slate-200 text-slate-800'
                    }`}
                  />
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    tabIndex={-1}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      saveBtnPressed
                        ? 'bg-emerald-600 text-white scale-[0.97] ring-4 ring-emerald-600/25'
                        : 'bg-slate-900 text-white'
                    }`}
                  >
                    {saveBtnPressed ? 'Clicking "Save website link"...' : 'Save website link'}
                  </button>

                  <span className="text-xs text-slate-500">
                    Dispatches native input + change events
                  </span>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Saved Websites Log (Simulated WebSaver Destination Table) */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Saved Websites Log
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {savedEntries.length} {savedEntries.length === 1 ? 'link' : 'links'} captured in
              simulator · Stored locally in your browser
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter saved links..."
                className="h-9 pl-8 pr-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 w-48 sm:w-56 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {savedEntries.length > 0 && (
              <button
                type="button"
                onClick={onClearEntries}
                className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-red-600 hover:border-red-200 transition-colors whitespace-nowrap shrink-0"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        {savedEntries.length > 0 && (
          <div className="px-6 py-2.5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-1.5 overflow-x-auto">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {filteredEntries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              {savedEntries.length === 0
                ? 'No websites saved in the simulator yet'
                : 'No saved websites match your current filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
              {savedEntries.length === 0
                ? 'Click "Click WebSaver Extension" in the simulated Chrome toolbar above to run the full background autofill and save flow.'
                : 'Try clearing your search query or switching back to the All category tab.'}
            </p>
            {savedEntries.length === 0 && (
              <button
                type="button"
                onClick={handleTriggerExtensionClick}
                disabled={isRunning}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                Run First Background Save
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Website Name &amp; URL</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Description &amp; Goal</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Saved</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-6 align-top max-w-[260px]">
                      <div className="font-medium text-slate-900 truncate">{entry.title}</div>
                      <a
                        href={entry.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-blue-600 hover:underline max-w-full"
                      >
                        <span className="truncate">{entry.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap text-slate-700 font-medium">
                      {entry.category}
                    </td>
                    <td className="py-3 px-4 align-top max-w-[360px]">
                      <div className="text-slate-700 line-clamp-2">{entry.description}</div>
                      <div className="mt-1 text-slate-500">Goal: {entry.goal}</div>
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap font-mono tabular-nums text-slate-500">
                      <div>{entry.savedAt}</div>
                      <div className="text-[11px] text-slate-400">{entry.durationMs} ms</div>
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label={`Remove ${entry.title}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
