import { useEffect, useState } from 'react';
import {
  BookmarkCheck,
  Code2,
  Download,
  Play,
  Settings2,
  Terminal,
} from 'lucide-react';
import { DEFAULT_CONFIG, ExtensionConfig, SavedWebEntry } from './extension/types';
import { downloadExtensionZip } from './extension/zipBuilder';
import { SimulatorView } from './components/SimulatorView';
import { ConfigView } from './components/ConfigView';
import { SourceCodeView } from './components/SourceCodeView';
import { InstallGuideView } from './components/InstallGuideView';

type TabKey = 'simulator' | 'config' | 'source' | 'install';

const CONFIG_STORAGE_KEY = 'websaver_ext_config_v1';
const SAVED_STORAGE_KEY = 'websaver_sim_entries_v1';

const NAV_ITEMS: { key: TabKey; label: string; icon: typeof Play }[] = [
  { key: 'simulator', label: 'Live Simulator', icon: Play },
  { key: 'config', label: 'Configuration', icon: Settings2 },
  { key: 'source', label: 'Source Code', icon: Code2 },
  { key: 'install', label: 'Install in Chrome', icon: Terminal },
];

const VIEW_TITLES: Record<TabKey, string> = {
  simulator: 'Live Simulator',
  config: 'Configuration',
  source: 'Source Code',
  install: 'Install in Chrome',
};

function loadInitialConfig(): ExtensionConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      selectorOverrides: {
        ...DEFAULT_CONFIG.selectorOverrides,
        ...(parsed.selectorOverrides || {}),
      },
      categoryRules:
        Array.isArray(parsed.categoryRules) && parsed.categoryRules.length > 0
          ? parsed.categoryRules
          : DEFAULT_CONFIG.categoryRules,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadInitialEntries(): SavedWebEntry[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('simulator');
  const [config, setConfig] = useState<ExtensionConfig>(loadInitialConfig);
  const [savedEntries, setSavedEntries] = useState<SavedWebEntry[]>(loadInitialEntries);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedEntries));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedEntries]);

  const handleDownloadZip = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadNotice(null);
    try {
      await downloadExtensionZip(config);
      setDownloadNotice('websaver-chrome-extension.zip downloaded');
      setTimeout(() => setDownloadNotice(null), 4000);
    } catch (err) {
      console.error('Failed to build extension zip:', err);
      setDownloadNotice('Unable to generate ZIP archive');
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveEntry = (entry: SavedWebEntry) => {
    setSavedEntries((prev) => [entry, ...prev]);
  };

  const handleDeleteEntry = (id: string) => {
    setSavedEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleClearEntries = () => {
    setSavedEntries([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200">
          <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <BookmarkCheck className="w-4 h-4" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            WebSaver Studio
          </span>
        </div>

        <nav className="p-4 flex-1 space-y-1" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Mapped Fields Reference */}
        <div className="p-5 border-t border-slate-200 text-xs space-y-2.5">
          <div className="font-semibold text-slate-900">Auto-Filled Fields</div>
          <ul className="space-y-1.5 text-slate-600">
            <li>1. Web link URL</li>
            <li>2. Website Name/title</li>
            <li>3. Category</li>
            <li>4. Website Description</li>
            <li>5. What I was doing/ my goal</li>
          </ul>
          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            Manifest V3 · Alt+Shift+S
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on Left, Single Primary Action on Right */}
        <header className="h-16 px-4 sm:px-8 bg-white border-b border-slate-200 flex items-center justify-between gap-6 sticky top-0 z-20">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="lg:hidden inline-flex items-center gap-2 font-display font-bold text-slate-900 whitespace-nowrap shrink-0">
              <span className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center">
                <BookmarkCheck className="w-3.5 h-3.5" />
              </span>
              WebSaver Studio
            </span>
            <span className="hidden lg:inline font-medium text-slate-500 whitespace-nowrap">
              Chrome Extension
            </span>
            <span className="hidden lg:inline text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="hidden lg:inline font-semibold text-slate-900 truncate">
              {VIEW_TITLES[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {downloadNotice && (
              <span className="hidden md:inline text-xs font-medium text-emerald-700 whitespace-nowrap">
                {downloadNotice}
              </span>
            )}
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloading}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{downloading ? 'Building ZIP...' : 'Download Extension (.zip)'}</span>
            </button>
          </div>
        </header>

        {/* Mobile Navigation Strip */}
        <nav
          className="lg:hidden flex items-center gap-1 px-4 py-2 bg-white border-b border-slate-200 overflow-x-auto"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1220px] w-full mx-auto">
          {activeTab === 'simulator' && (
            <SimulatorView
              config={config}
              savedEntries={savedEntries}
              onSaveEntry={handleSaveEntry}
              onDeleteEntry={handleDeleteEntry}
              onClearEntries={handleClearEntries}
            />
          )}
          {activeTab === 'config' && (
            <ConfigView config={config} onChange={setConfig} />
          )}
          {activeTab === 'source' && (
            <SourceCodeView
              config={config}
              onDownloadZip={handleDownloadZip}
              downloading={downloading}
            />
          )}
          {activeTab === 'install' && (
            <InstallGuideView
              config={config}
              onDownloadZip={handleDownloadZip}
              downloading={downloading}
            />
          )}
        </main>
      </div>
    </div>
  );
}
