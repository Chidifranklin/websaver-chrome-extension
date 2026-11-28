import React, { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { CategoryRule, DEFAULT_CONFIG, ExtensionConfig } from '../extension/types';

interface ConfigViewProps {
  config: ExtensionConfig;
  onChange: (next: ExtensionConfig) => void;
}

export const ConfigView: React.FC<ConfigViewProps> = ({ config, onChange }) => {
  const [newCategory, setNewCategory] = useState('');
  const [newKeywords, setNewKeywords] = useState('');

  const updateField = <K extends keyof ExtensionConfig>(key: K, value: ExtensionConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const updateSelector = (key: keyof ExtensionConfig['selectorOverrides'], value: string) => {
    onChange({
      ...config,
      selectorOverrides: {
        ...config.selectorOverrides,
        [key]: value,
      },
    });
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim() || !newKeywords.trim()) return;
    const rule: CategoryRule = {
      id: `rule-${Date.now()}`,
      category: newCategory.trim(),
      keywords: newKeywords.trim(),
    };
    updateField('categoryRules', [rule, ...config.categoryRules]);
    setNewCategory('');
    setNewKeywords('');
  };

  const handleRemoveRule = (id: string) => {
    updateField(
      'categoryRules',
      config.categoryRules.filter((r) => r.id !== id)
    );
  };

  const handleUpdateRule = (id: string, field: 'category' | 'keywords', value: string) => {
    updateField(
      'categoryRules',
      config.categoryRules.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Extension Configuration &amp; Field Mapping
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Every change here updates both the Live Simulator and the generated Manifest V3 source
            files inside your downloadable Chrome extension package.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange(DEFAULT_CONFIG)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset to Defaults
        </button>
      </div>

      {/* Section 1: Destination & Background Behavior */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Destination &amp; Background Tab Behavior
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Controls where the extension submits extracted webpage data and how silently it completes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="cfg-target-url" className="block text-xs font-medium text-slate-700 mb-1.5">
              Target WebSaver URL
            </label>
            <input
              id="cfg-target-url"
              type="url"
              value={config.targetUrl}
              onChange={(e) => updateField('targetUrl', e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-delay" className="block text-xs font-medium text-slate-700 mb-1.5">
              Auto-close grace delay (milliseconds)
            </label>
            <input
              id="cfg-delay"
              type="number"
              min={800}
              max={15000}
              step={100}
              value={config.autoCloseDelayMs}
              onChange={(e) => updateField('autoCloseDelayMs', Number(e.target.value) || 2500)}
              className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-6 pt-2">
          <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={config.autoCloseTab}
              onChange={(e) => updateField('autoCloseTab', e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span>Automatically close background tab after clicking &ldquo;Save website link&rdquo;</span>
          </label>

          <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showInPageToast}
              onChange={(e) => updateField('showInPageToast', e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span>Show subtle confirmation toast on the active tab</span>
          </label>
        </div>
      </section>

      {/* Section 2: Goal & Category Inference Rules */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Category &amp; Goal Inference
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically derives the &ldquo;Category&rdquo; and &ldquo;What I was doing/ my goal&rdquo; fields
            from the active webpage&apos;s URL, headings, metadata, and highlighted text.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="cfg-default-cat" className="block text-xs font-medium text-slate-700 mb-1.5">
              Default fallback category
            </label>
            <input
              id="cfg-default-cat"
              type="text"
              value={config.defaultCategory}
              onChange={(e) => updateField('defaultCategory', e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-goal-tpl" className="block text-xs font-medium text-slate-700 mb-1.5">
              Default goal template
            </label>
            <input
              id="cfg-goal-tpl"
              type="text"
              value={config.goalTemplate}
              onChange={(e) => updateField('goalTemplate', e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              Variables: <code className="text-slate-700">{'{{topic}}'}</code> ·{' '}
              <code className="text-slate-700">{'{{title}}'}</code> ·{' '}
              <code className="text-slate-700">{'{{domain}}'}</code> ·{' '}
              <code className="text-slate-700">{'{{category}}'}</code>
            </p>
          </div>
        </div>

        {/* Add Category Rule Form */}
        <form onSubmit={handleAddRule} className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-800 mb-2.5">
            Domain &amp; Keyword Category Rules
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Category name (e.g. Cloud Ops)"
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 sm:w-48 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <input
              type="text"
              value={newKeywords}
              onChange={(e) => setNewKeywords(e.target.value)}
              placeholder="Comma-separated domains or keywords (e.g. aws.amazon.com, cloud.google.com, kubernetes)"
              className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-xs font-mono text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Rule
            </button>
          </div>
        </form>

        {/* Rules Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2.5 px-3 w-44">Category</th>
                <th className="py-2.5 px-3">Matched Domains &amp; Keywords</th>
                <th className="py-2.5 px-3 text-right w-16">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {config.categoryRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 align-middle">
                    <input
                      type="text"
                      value={rule.category}
                      onChange={(e) => handleUpdateRule(rule.id, 'category', e.target.value)}
                      className="w-full rounded border border-transparent hover:border-slate-200 focus:border-blue-600 bg-transparent px-1.5 py-1 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none"
                    />
                  </td>
                  <td className="py-2 px-3 align-middle">
                    <input
                      type="text"
                      value={rule.keywords}
                      onChange={(e) => handleUpdateRule(rule.id, 'keywords', e.target.value)}
                      className="w-full rounded border border-transparent hover:border-slate-200 focus:border-blue-600 bg-transparent px-1.5 py-1 text-xs font-mono text-slate-600 focus:bg-white focus:outline-none"
                    />
                  </td>
                  <td className="py-2 px-3 align-middle text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(rule.id)}
                      aria-label={`Delete ${rule.category} rule`}
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Advanced Selector Overrides */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Field Matching &amp; Optional CSS Selector Overrides
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            By default, the extension automatically discovers all five fields and the save button
            on <span className="font-mono text-slate-700">{config.targetUrl}</span> via labels,
            placeholders, ARIA attributes, and nearby text. Provide explicit CSS selectors only if
            you want to pin a specific element.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { key: 'url' as const, label: 'Web link URL', placeholder: 'Auto-detect by label / type="url"' },
            { key: 'title' as const, label: 'Website Name/title', placeholder: 'Auto-detect by label / placeholder' },
            { key: 'category' as const, label: 'Category', placeholder: 'Auto-detect <select>, combobox, or input' },
            { key: 'description' as const, label: 'Website Description', placeholder: 'Auto-detect textarea / description' },
            { key: 'goal' as const, label: 'What I was doing/ my goal', placeholder: 'Auto-detect by goal / doing label' },
            { key: 'submitButton' as const, label: '"Save website link" button', placeholder: 'Auto-detect button text / submit' },
          ].map((item) => (
            <div key={item.key}>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {item.label}
              </label>
              <input
                type="text"
                value={config.selectorOverrides[item.key]}
                onChange={(e) => updateSelector(item.key, e.target.value)}
                placeholder={item.placeholder}
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
