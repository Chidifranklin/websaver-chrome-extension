import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { ExtensionConfig } from '../extension/types';
import { generateExtensionFiles } from '../extension/extensionFiles';
import { renderExtensionIconPng } from '../extension/zipBuilder';

interface SourceCodeViewProps {
  config: ExtensionConfig;
  onDownloadZip: () => void;
  downloading: boolean;
}

export const SourceCodeView: React.FC<SourceCodeViewProps> = ({
  config,
  onDownloadZip,
  downloading,
}) => {
  const files = useMemo(() => generateExtensionFiles(config), [config]);
  const [selectedPath, setSelectedPath] = useState<string>(files[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [iconPreviews, setIconPreviews] = useState<{ size: number; url: string }[]>([]);

  useEffect(() => {
    let mounted = true;
    const urls: string[] = [];

    Promise.all([16, 48, 128].map(async (size) => ({ size, blob: await renderExtensionIconPng(size) })))
      .then((results) => {
        if (!mounted) return;
        const previews = results.map(({ size, blob }) => {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          return { size, url };
        });
        setIconPreviews(previews);
      })
      .catch(() => {});

    return () => {
      mounted = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];
  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      // Fallback copy
      const ta = document.createElement('textarea');
      ta.value = activeFile.content;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 2000);
    }
  };

  const handleDownloadSingleFile = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.path;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Manifest V3 Extension Source Code
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Inspect every generated file before installing. All settings configured in the
            Configuration view are automatically compiled into <code className="text-xs">manifest.json</code>{' '}
            and <code className="text-xs">background.js</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={downloading}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          {downloading ? 'Packaging ZIP...' : 'Download Full Package (.zip)'}
        </button>
      </div>

      {/* File Explorer + Code Viewer */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-[260px_1fr]">
        {/* Left File Tree */}
        <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-6">
          <div>
            <div className="text-xs font-semibold text-slate-500 px-2 pb-2">
              websaver-chrome-extension/
            </div>
            <ul className="space-y-1">
              {files.map((file) => {
                const isActive = file.path === activeFile.path;
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-white text-slate-900 font-semibold border border-slate-200 shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono truncate">{file.path}</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                        {(file.content.length / 1024).toFixed(1)}k
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Bundled PNG Icons Preview */}
          <div className="pt-4 border-t border-slate-200 px-2">
            <div className="text-xs font-semibold text-slate-700">Bundled PNG Icons</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Generated cleanly into <code className="font-mono">icons/</code> inside the ZIP.
            </p>
            <div className="mt-3 flex items-end gap-4">
              {iconPreviews.map((icon) => (
                <div key={icon.size} className="flex flex-col items-center gap-1.5">
                  <img
                    src={icon.url}
                    alt={`Extension icon ${icon.size}x${icon.size}`}
                    width={Math.min(icon.size, 40)}
                    height={Math.min(icon.size, 40)}
                    className="rounded shadow-xs"
                  />
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    {icon.size}px
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Code Panel */}
        <div className="flex flex-col min-w-0">
          <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-slate-900">
                {activeFile.path}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{activeFile.description}</div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedPath === activeFile.path ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy File
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadSingleFile}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Save File
              </button>
            </div>
          </div>

          <div className="bg-slate-950 text-slate-100 overflow-auto max-h-[620px] p-4 font-mono text-xs leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index} className="hover:bg-slate-900/80">
                    <td className="select-none pr-4 text-right text-slate-600 tabular-nums align-top w-10">
                      {index + 1}
                    </td>
                    <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
