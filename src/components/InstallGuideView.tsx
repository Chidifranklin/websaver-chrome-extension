import React from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { ExtensionConfig } from '../extension/types';

interface InstallGuideViewProps {
  config: ExtensionConfig;
  onDownloadZip: () => void;
  downloading: boolean;
}

const STEPS = [
  {
    index: '01',
    title: 'Download and extract the extension package',
    detail:
      'Click "Download Extension (.zip)" to generate the complete Manifest V3 extension folder including manifest.json, background.js, the Options UI, and all PNG icons. Unzip the archive to a permanent folder on your machine.',
  },
  {
    index: '02',
    title: 'Open Chrome Extensions management',
    detail:
      'Open Google Chrome, type chrome://extensions into the address bar, and press Enter. Toggle Developer mode on in the top-right corner of the page.',
  },
  {
    index: '03',
    title: 'Load the unpacked folder',
    detail:
      'Click Load unpacked in the top-left toolbar and select the unzipped websaver-chrome-extension folder (the folder containing manifest.json).',
  },
  {
    index: '04',
    title: 'Pin WebSaver and click on any active website',
    detail:
      'Click the Chrome puzzle piece icon in your toolbar and pin WebSaver One-Click Auto-Fill. Whenever you click it (or press Alt+Shift+S), it reads the active webpage metadata, fills all five fields on https://websaver.ai.studio in a background tab, clicks "Save website link", and flashes a green checkmark badge.',
  },
];

const PERMISSIONS = [
  {
    name: 'activeTab',
    purpose:
      'Grants temporary read access strictly to the webpage you are viewing when you click the extension icon — never tracks browsing history passively.',
  },
  {
    name: 'scripting',
    purpose:
      'Injects the metadata extractor into the active tab and the React-safe autofill & button-click script into the background WebSaver tab.',
  },
  {
    name: 'tabs',
    purpose:
      'Opens https://websaver.ai.studio silently with active: false, waits for page load, and closes it cleanly after submission completes.',
  },
  {
    name: 'storage',
    purpose:
      'Persists your target URL, category rules, goal template, and optional CSS selector overrides via chrome.storage.sync.',
  },
  {
    name: 'contextMenus',
    purpose:
      'Adds a right-click "Save this website to WebSaver" menu entry and quick access to Extension Options.',
  },
];

export const InstallGuideView: React.FC<InstallGuideViewProps> = ({
  config,
  onDownloadZip,
  downloading,
}) => {
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Install in Google Chrome
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Load the Manifest V3 extension into Chrome in under a minute. No build step or API key
            required.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={downloading}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          {downloading ? 'Packaging ZIP...' : 'Download Extension (.zip)'}
        </button>
      </div>

      {/* Editorial 4-Step Guide */}
      <section className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
        {STEPS.map((step) => (
          <div key={step.index} className="p-6 flex flex-col sm:flex-row gap-4 sm:gap-8">
            <div className="font-mono text-sm font-semibold text-blue-600 tabular-nums shrink-0 sm:w-8">
              {step.index}.
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">{step.title}</h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-3xl">
                {step.detail}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Permissions Transparency Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Manifest V3 Permissions Breakdown
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Host access is scoped exclusively to{' '}
            <code className="font-mono text-slate-700">{config.targetUrl}</code>.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2.5 px-6 w-44">Permission</th>
                <th className="py-2.5 px-6">Why it is required</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSIONS.map((perm) => (
                <tr key={perm.name}>
                  <td className="py-3 px-6 font-mono font-medium text-slate-900">{perm.name}</td>
                  <td className="py-3 px-6 text-slate-600 leading-relaxed">{perm.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Practical Tips */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Operational Notes</h2>
        <ul className="space-y-2.5 text-sm text-slate-600 list-disc pl-5">
          <li>
            <strong className="font-medium text-slate-900">First-time sign in:</strong> Make sure
            you are signed in to{' '}
            <a
              href={config.targetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs text-blue-600 hover:underline"
            >
              {config.targetUrl}
              <ExternalLink className="w-3 h-3" />
            </a>{' '}
            in Chrome. If a login screen is ever detected during a background save, the extension
            automatically focuses the tab so you can sign in once.
          </li>
          <li>
            <strong className="font-medium text-slate-900">Selection-aware goals:</strong> Highlight
            a sentence on any article before clicking the extension icon to embed that exact quote
            into the &ldquo;What I was doing/ my goal&rdquo; field automatically.
          </li>
          <li>
            <strong className="font-medium text-slate-900">Restricted browser pages:</strong> Chrome
            forbids extensions from reading internal pages like <code className="text-xs">chrome://</code>{' '}
            or the Chrome Web Store; clicking the icon on those pages safely flashes an amber/red{' '}
            <code className="text-xs">!</code> badge without erroring.
          </li>
        </ul>
      </section>
    </div>
  );
};
