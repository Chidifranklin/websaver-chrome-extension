import { ExtensionConfig, GeneratedExtensionFile } from './types';

function deriveHostPermission(targetUrl: string): string {
  try {
    const parsed = new URL(targetUrl);
    return `${parsed.origin}/*`;
  } catch {
    return 'https://websaver.ai.studio/*';
  }
}

export function generateExtensionFiles(config: ExtensionConfig): GeneratedExtensionFile[] {
  const hostPermission = deriveHostPermission(config.targetUrl);
  const hostPermissions = Array.from(
    new Set(['https://websaver.ai.studio/*', hostPermission])
  );

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: 'WebSaver One-Click Auto-Fill',
      version: '1.0.0',
      description:
        'Captures the active webpage URL, title, metadata description, category, and goal, then seamlessly autofills and submits https://websaver.ai.studio in the background.',
      permissions: ['activeTab', 'scripting', 'tabs', 'storage', 'contextMenus'],
      host_permissions: hostPermissions,
      background: {
        service_worker: 'background.js',
      },
      action: {
        default_title: 'Save current website to WebSaver',
        default_icon: {
          '16': 'icons/icon16.png',
          '48': 'icons/icon48.png',
          '128': 'icons/icon128.png',
        },
      },
      options_ui: {
        page: 'options.html',
        open_in_tab: true,
      },
      commands: {
        _execute_action: {
          suggested_key: {
            default: 'Alt+Shift+S',
            mac: 'Alt+Shift+S',
          },
          description: 'Save the current active tab to WebSaver in the background',
        },
      },
      icons: {
        '16': 'icons/icon16.png',
        '48': 'icons/icon48.png',
        '128': 'icons/icon128.png',
      },
    },
    null,
    2
  );

  const serializedDefaults = JSON.stringify(config, null, 2);

  const backgroundJs = `// WebSaver One-Click Auto-Fill — Manifest V3 Service Worker
// Runs seamlessly in the background whenever the toolbar icon is clicked.

const DEFAULT_SETTINGS = ${serializedDefaults};

const activeJobs = new Set();

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(null);
  const merged = {
    ...DEFAULT_SETTINGS,
    ...existing,
    selectorOverrides: {
      ...DEFAULT_SETTINGS.selectorOverrides,
      ...(existing.selectorOverrides || {}),
    },
    categoryRules:
      Array.isArray(existing.categoryRules) && existing.categoryRules.length > 0
        ? existing.categoryRules
        : DEFAULT_SETTINGS.categoryRules,
  };
  await chrome.storage.sync.set(merged);

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'websaver-save-page',
      title: 'Save this website to WebSaver',
      contexts: ['page', 'selection'],
    });
    chrome.contextMenus.create({
      id: 'websaver-open-options',
      title: 'WebSaver Auto-Fill Settings',
      contexts: ['action'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'websaver-open-options') {
    chrome.runtime.openOptionsPage();
    return;
  }
  if (info.menuItemId === 'websaver-save-page' && tab && tab.id) {
    runBackgroundSaveFlow(tab);
  }
});

chrome.action.onClicked.addListener((tab) => {
  if (tab && tab.id) {
    runBackgroundSaveFlow(tab);
  }
});

async function getSettings() {
  const stored = await chrome.storage.sync.get(null);
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    selectorOverrides: {
      ...DEFAULT_SETTINGS.selectorOverrides,
      ...(stored.selectorOverrides || {}),
    },
    categoryRules:
      Array.isArray(stored.categoryRules) && stored.categoryRules.length > 0
        ? stored.categoryRules
        : DEFAULT_SETTINGS.categoryRules,
  };
}

function setBadge(tabId, text, color) {
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  if (color) {
    chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
  }
}

function clearBadgeAfter(tabId, delayMs) {
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  }, delayMs);
}

function isRestrictedUrl(url) {
  if (!url) return true;
  return /^(chrome|chrome-extension|edge|about|devtools|view-source):/i.test(url);
}

function waitForTabComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timer);
      resolve(ok);
    };

    const onUpdated = (updatedTabId, changeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === 'complete') {
        finish(true);
      }
    };

    chrome.tabs.onUpdated.addListener(onUpdated);

    chrome.tabs.get(tabId, (tab) => {
      if (chrome.runtime.lastError) {
        finish(false);
        return;
      }
      if (tab && tab.status === 'complete') {
        finish(true);
      }
    });

    const timer = setTimeout(() => finish(true), timeoutMs);
  });
}

async function runBackgroundSaveFlow(activeTab) {
  const sourceTabId = activeTab.id;
  if (!sourceTabId || activeJobs.has(sourceTabId)) return;

  if (isRestrictedUrl(activeTab.url)) {
    setBadge(sourceTabId, '!', '#DC2626');
    clearBadgeAfter(sourceTabId, 3000);
    return;
  }

  activeJobs.add(sourceTabId);
  setBadge(sourceTabId, '...', '#2563EB');

  let bgTabId = null;

  try {
    const settings = await getSettings();

    // 1. Extract URL, Title, Description, Category, and Goal from the active tab
    let extracted = null;
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: sourceTabId },
        func: extractActivePageMetadata,
        args: [settings],
      });
      extracted = results && results[0] ? results[0].result : null;
    } catch {
      extracted = null;
    }

    if (!extracted) {
      let fallbackDomain = 'website';
      try {
        fallbackDomain = new URL(activeTab.url).hostname.replace(/^www\\./i, '');
      } catch {}
      extracted = {
        url: activeTab.url || '',
        title: activeTab.title || fallbackDomain,
        category: settings.defaultCategory || 'Reference',
        description: \`Saved webpage from \${fallbackDomain}: \${activeTab.title || activeTab.url}\`,
        goal: \`Researching \${activeTab.title || fallbackDomain} on \${fallbackDomain}\`,
      };
    }

    // 2. Open target WebSaver page silently in a background tab (active: false)
    const bgTab = await chrome.tabs.create({
      url: settings.targetUrl || 'https://websaver.ai.studio',
      active: false,
    });
    bgTabId = bgTab.id;

    await waitForTabComplete(bgTabId, 15000);

    // 3. Inject autofill & auto-click script into https://websaver.ai.studio
    const fillResults = await chrome.scripting.executeScript({
      target: { tabId: bgTabId },
      func: autofillAndSubmitWebSaver,
      args: [extracted, settings],
    });

    const outcome = fillResults && fillResults[0] ? fillResults[0].result : null;

    if (outcome && outcome.ok) {
      setBadge(sourceTabId, '✓', '#16A34A');
      clearBadgeAfter(sourceTabId, 3500);

      if (settings.showInPageToast) {
        chrome.scripting
          .executeScript({
            target: { tabId: sourceTabId },
            func: showInPageToast,
            args: [
              {
                status: 'success',
                title: 'Saved to WebSaver',
                detail: \`\${extracted.title} · \${extracted.category}\`,
              },
            ],
          })
          .catch(() => {});
      }

      // Allow network request on WebSaver to finish cleanly, then close background tab
      if (settings.autoCloseTab && bgTabId) {
        const closeDelay = Math.max(800, Number(settings.autoCloseDelayMs) || 2500);
        setTimeout(() => {
          chrome.tabs.remove(bgTabId).catch(() => {});
        }, closeDelay);
      }
    } else {
      // Bring background tab to foreground if login is required or form wasn't detected
      setBadge(sourceTabId, '!', '#D97706');
      clearBadgeAfter(sourceTabId, 4500);

      if (bgTabId) {
        chrome.tabs.update(bgTabId, { active: true }).catch(() => {});
      }

      if (settings.showInPageToast) {
        chrome.scripting
          .executeScript({
            target: { tabId: sourceTabId },
            func: showInPageToast,
            args: [
              {
                status: 'warning',
                title: 'WebSaver needs attention',
                detail: (outcome && outcome.reason) || 'Please sign in or verify form fields on WebSaver.',
              },
            ],
          })
          .catch(() => {});
      }
    }
  } catch (err) {
    setBadge(sourceTabId, '!', '#DC2626');
    clearBadgeAfter(sourceTabId, 4000);
    if (bgTabId) {
      chrome.tabs.update(bgTabId, { active: true }).catch(() => {});
    }
    console.error('[WebSaver Auto-Fill] Error:', err);
  } finally {
    activeJobs.delete(sourceTabId);
  }
}

/**
 * Injected into the currently active tab to extract URL, Website Name/Title,
 * Metadata Description, inferred Category, and "What I was doing / my goal".
 */
function extractActivePageMetadata(settings) {
  const getMeta = (selectors) => {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const content = (el.getAttribute('content') || '').trim();
        if (content) return content;
      }
    }
    return '';
  };

  const url = window.location.href;
  let domain = 'website';
  try {
    domain = new URL(url).hostname.replace(/^www\\./i, '');
  } catch {}

  const ogTitle = getMeta(['meta[property="og:title"]', 'meta[name="twitter:title"]']);
  const siteName = getMeta(['meta[property="og:site_name"]', 'meta[name="application-name"]']);
  const rawTitle = (document.title || ogTitle || siteName || domain).replace(/\\s+/g, ' ').trim();

  // Extract description from meta tags -> JSON-LD -> first meaningful paragraph
  let description = getMeta([
    'meta[name="description"]',
    'meta[property="og:description"]',
    'meta[name="twitter:description"]',
    'meta[itemprop="description"]',
  ]);

  if (!description) {
    try {
      const ldScripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (const s of ldScripts) {
        const parsed = JSON.parse(s.textContent || '{}');
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items) {
          if (item && typeof item.description === 'string' && item.description.trim().length > 20) {
            description = item.description.trim();
            break;
          }
        }
        if (description) break;
      }
    } catch {}
  }

  if (!description) {
    const paragraphs = Array.from(document.querySelectorAll('main p, article p, p'));
    for (const p of paragraphs) {
      const txt = (p.innerText || p.textContent || '').replace(/\\s+/g, ' ').trim();
      if (txt.length >= 45) {
        description = txt.length > 240 ? txt.slice(0, 237) + '...' : txt;
        break;
      }
    }
  }

  if (!description) {
    description = \`Webpage on \${siteName || domain}: \${rawTitle}\`;
  }

  const ogType = getMeta(['meta[property="og:type"]']);
  const h1El = document.querySelector('h1');
  const h1Text = h1El ? (h1El.innerText || h1El.textContent || '').replace(/\\s+/g, ' ').trim() : '';

  // Infer Category from configurable keyword rules
  const haystack = \`\${url} \${rawTitle} \${siteName} \${description} \${ogType}\`.toLowerCase();
  let category = settings.defaultCategory || 'Reference';
  const rules = Array.isArray(settings.categoryRules) ? settings.categoryRules : [];

  for (const rule of rules) {
    const tokens = String(rule.keywords || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.some((token) => haystack.includes(token))) {
      category = rule.category;
      break;
    }
  }

  // Infer "What I was doing / my goal" from active selection, page type, or heading
  const selection = (window.getSelection ? window.getSelection().toString() : '').replace(/\\s+/g, ' ').trim();
  const topic = (h1Text || rawTitle || domain).slice(0, 85);
  const lowerUrl = url.toLowerCase();
  let goal = '';

  if (selection.length > 4) {
    const snippet = selection.length > 110 ? selection.slice(0, 107) + '...' : selection;
    goal = \`Reviewing "\${snippet}" on \${siteName || domain}\`;
  } else if (lowerUrl.includes('youtube.com/watch') || lowerUrl.includes('vimeo.com')) {
    goal = \`Watching "\${topic}" on \${siteName || domain}\`;
  } else if (lowerUrl.includes('github.com/')) {
    goal = \`Exploring repository \${topic} on GitHub\`;
  } else if (lowerUrl.includes('/docs/') || lowerUrl.includes('developer.mozilla.org') || lowerUrl.includes('help.')) {
    goal = \`Reading documentation for \${topic} on \${siteName || domain}\`;
  } else {
    const tpl = settings.goalTemplate || 'Researching {{topic}} on {{domain}}';
    goal = tpl
      .replace(/\\{\\{topic\\}\\}/gi, topic)
      .replace(/\\{\\{title\\}\\}/gi, rawTitle)
      .replace(/\\{\\{domain\\}\\}/gi, siteName || domain)
      .replace(/\\{\\{category\\}\\}/gi, category);
  }

  return {
    url,
    title: rawTitle,
    category,
    description: description.replace(/\\s+/g, ' ').trim(),
    goal,
  };
}

/**
 * Injected into https://websaver.ai.studio in the background tab.
 * Waits for the form to render, fills all 5 fields with React-compatible events,
 * and clicks "Save website link".
 */
async function autofillAndSubmitWebSaver(payload, settings) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const normalize = (str) =>
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const isVisible = (el) => {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  const getControlSignature = (el) => {
    const parts = [];
    if (el.id) {
      const explicitLabels = document.querySelectorAll(\`label[for="\${CSS.escape(el.id)}"]\`);
      explicitLabels.forEach((lbl) => parts.push(lbl.innerText || lbl.textContent || ''));
    }
    const wrappingLabel = el.closest('label');
    if (wrappingLabel) {
      parts.push(wrappingLabel.innerText || wrappingLabel.textContent || '');
    }
    const ariaLabelledBy = el.getAttribute('aria-labelledby');
    if (ariaLabelledBy) {
      ariaLabelledBy.split(/\\s+/).forEach((id) => {
        const ref = document.getElementById(id);
        if (ref) parts.push(ref.innerText || ref.textContent || '');
      });
    }
    parts.push(el.getAttribute('aria-label') || '');
    parts.push(el.getAttribute('placeholder') || '');
    parts.push(el.getAttribute('name') || '');
    parts.push(el.getAttribute('id') || '');
    parts.push(el.getAttribute('data-testid') || '');

    // Check immediate sibling or parent container label text (common in React/Tailwind forms)
    const parent = el.parentElement;
    if (parent) {
      const siblingLabel = parent.querySelector('label, legend, span, p');
      if (siblingLabel && !siblingLabel.contains(el)) {
        const txt = (siblingLabel.innerText || siblingLabel.textContent || '').trim();
        if (txt.length > 0 && txt.length < 80) parts.push(txt);
      }
      const grandParent = parent.parentElement;
      if (grandParent) {
        const gpLabel = grandParent.querySelector(':scope > label, :scope > div > label');
        if (gpLabel) {
          const txt = (gpLabel.innerText || gpLabel.textContent || '').trim();
          if (txt.length > 0 && txt.length < 80) parts.push(txt);
        }
      }
    }

    return normalize(parts.join(' '));
  };

  const setNativeValue = async (el, rawValue) => {
    const value = String(rawValue ?? '');
    el.focus();

    if (el.tagName === 'SELECT') {
      const options = Array.from(el.options);
      const targetNorm = normalize(value);
      let chosen =
        options.find((o) => normalize(o.text) === targetNorm || normalize(o.value) === targetNorm) ||
        options.find((o) => o.value && (normalize(o.text).includes(targetNorm) || targetNorm.includes(normalize(o.text)))) ||
        options.find((o) => /general|other|reference|misc/i.test(o.text)) ||
        options.find((o) => o.value && !o.disabled);

      if (chosen) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
        if (setter) setter.call(el, chosen.value);
        else el.value = chosen.value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      el.blur();
      return true;
    }

    if (el.getAttribute('role') === 'combobox' && el.tagName !== 'INPUT') {
      el.click();
      await sleep(150);
      const optionEls = Array.from(document.querySelectorAll('[role="option"], [data-radix-collection-item]'));
      const targetNorm = normalize(value);
      const match =
        optionEls.find((o) => normalize(o.innerText).includes(targetNorm)) ||
        optionEls.find((o) => /general|other|reference/i.test(o.innerText)) ||
        optionEls[0];
      if (match) match.click();
      return true;
    }

    if (el.isContentEditable) {
      el.textContent = value;
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: value }));
      el.blur();
      return true;
    }

    const proto =
      el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(el, value);
    } else {
      el.value = value;
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
    return true;
  };

  const FIELD_SPECS = [
    {
      key: 'url',
      override: settings.selectorOverrides?.url,
      value: payload.url,
      phrases: ['web link url', 'website url', 'web link', 'link url', 'url', 'website link', 'href'],
      preferType: 'url',
    },
    {
      key: 'title',
      override: settings.selectorOverrides?.title,
      value: payload.title,
      phrases: ['website name title', 'website name', 'website title', 'site name', 'page title', 'title', 'name'],
    },
    {
      key: 'category',
      override: settings.selectorOverrides?.category,
      value: payload.category,
      phrases: ['category', 'folder', 'collection', 'tag', 'group', 'topic'],
    },
    {
      key: 'description',
      override: settings.selectorOverrides?.description,
      value: payload.description,
      phrases: ['website description', 'page description', 'meta description', 'description', 'summary', 'about'],
      preferTextarea: true,
    },
    {
      key: 'goal',
      override: settings.selectorOverrides?.goal,
      value: payload.goal,
      phrases: [
        'what i was doing my goal',
        'what i was doing',
        'my goal',
        'goal',
        'purpose',
        'doing',
        'notes',
        'context',
        'reason',
      ],
    },
  ];

  const findFormControls = () => {
    const raw = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), textarea, select, [role="combobox"], [contenteditable="true"]'
      )
    );
    return raw.filter((el) => !el.disabled && !el.readOnly && isVisible(el));
  };

  const tryOpenAddModalIfNeeded = () => {
    const buttons = Array.from(document.querySelectorAll('button, [role="button"], a'));
    const opener = buttons.find((btn) => {
      if (!isVisible(btn)) return false;
      const txt = normalize(btn.innerText || btn.textContent || btn.getAttribute('aria-label') || '');
      return (
        txt === 'add website' ||
        txt === 'add link' ||
        txt === 'add website link' ||
        txt === 'new website' ||
        txt === 'new link' ||
        txt === 'save new link'
      );
    });
    if (opener) {
      opener.click();
      return true;
    }
    return false;
  };

  // Poll up to 12 seconds for SPA hydration and form availability
  let controls = [];
  let openedModalOnce = false;
  const deadline = Date.now() + 12000;

  while (Date.now() < deadline) {
    controls = findFormControls();
    if (controls.length >= 2) break;
    if (!openedModalOnce && Date.now() > deadline - 10500) {
      openedModalOnce = tryOpenAddModalIfNeeded();
    }
    await sleep(300);
  }

  if (controls.length === 0) {
    const pageText = normalize(document.body?.innerText || '');
    const needsAuth = pageText.includes('sign in') || pageText.includes('log in') || pageText.includes('login');
    return {
      ok: false,
      needsAuth,
      reason: needsAuth
        ? 'Sign in to https://websaver.ai.studio to enable one-click background saving.'
        : 'Form fields were not detected on https://websaver.ai.studio.',
    };
  }

  // Match and fill all 5 fields
  const usedControls = new Set();
  const filledFields = [];
  const missingFields = [];
  let primaryForm = null;

  for (const spec of FIELD_SPECS) {
    let matchedEl = null;

    if (spec.override && spec.override.trim()) {
      try {
        const customEl = document.querySelector(spec.override.trim());
        if (customEl && !usedControls.has(customEl)) {
          matchedEl = customEl;
        }
      } catch {}
    }

    if (!matchedEl) {
      let bestScore = 0;
      for (const el of controls) {
        if (usedControls.has(el)) continue;
        const sig = getControlSignature(el);
        let score = 0;

        for (let i = 0; i < spec.phrases.length; i++) {
          const phrase = spec.phrases[i];
          if (sig === phrase) {
            score = Math.max(score, 120 - i * 5);
          } else if (sig.includes(phrase)) {
            score = Math.max(score, 85 - i * 5);
          }
        }

        if (spec.preferType && el.getAttribute('type') === spec.preferType) {
          score += 25;
        }
        if (spec.preferTextarea && el.tagName === 'TEXTAREA') {
          score += 10;
        }

        if (score > bestScore) {
          bestScore = score;
          matchedEl = el;
        }
      }
    }

    if (matchedEl) {
      usedControls.add(matchedEl);
      if (!primaryForm && matchedEl.form) primaryForm = matchedEl.form;
      await setNativeValue(matchedEl, spec.value);
      filledFields.push(spec.key);
    } else {
      missingFields.push(spec.key);
    }
  }

  if (filledFields.length === 0) {
    return {
      ok: false,
      reason: 'Could not match any WebSaver form fields. Customize selectors in Extension Options.',
    };
  }

  // Wait briefly for framework state updates to settle before clicking Save
  await sleep(220);

  let saveButton = null;
  if (settings.selectorOverrides?.submitButton?.trim()) {
    try {
      saveButton = document.querySelector(settings.selectorOverrides.submitButton.trim());
    } catch {}
  }

  if (!saveButton) {
    const candidateButtons = Array.from(
      document.querySelectorAll('button, input[type="submit"], [role="button"]')
    ).filter((btn) => isVisible(btn) && !btn.disabled);

    const buttonTargets = [
      'save website link',
      'save link',
      'save website',
      'save bookmark',
      'add website link',
      'save',
    ];

    let bestBtnScore = 0;
    for (const btn of candidateButtons) {
      const txt = normalize(btn.innerText || btn.textContent || btn.value || btn.getAttribute('aria-label') || '');
      let score = 0;
      for (let i = 0; i < buttonTargets.length; i++) {
        const phrase = buttonTargets[i];
        if (txt === phrase) score = Math.max(score, 120 - i * 10);
        else if (txt.includes(phrase)) score = Math.max(score, 90 - i * 10);
      }
      if (primaryForm && primaryForm.contains(btn)) {
        score += 15;
      }
      if (btn.getAttribute('type') === 'submit') {
        score += 8;
      }
      if (score > bestBtnScore) {
        bestBtnScore = score;
        saveButton = btn;
      }
    }
  }

  if (!saveButton) {
    return {
      ok: false,
      filledFields,
      missingFields,
      reason: 'Fields were filled, but the "Save website link" button was not found.',
    };
  }

  saveButton.scrollIntoView({ behavior: 'instant', block: 'center' });
  saveButton.click();

  return {
    ok: true,
    filledFields,
    missingFields,
    clickedButton: (saveButton.innerText || saveButton.value || 'Save website link').trim(),
  };
}

/**
 * Displays a crisp, isolated Shadow-DOM confirmation toast on the active tab.
 */
function showInPageToast(message) {
  const existingHost = document.getElementById('websaver-autofill-toast-host');
  if (existingHost) existingHost.remove();

  const host = document.createElement('div');
  host.id = 'websaver-autofill-toast-host';
  host.style.position = 'fixed';
  host.style.bottom = '20px';
  host.style.right = '20px';
  host.style.zIndex = '2147483647';
  host.style.pointerEvents = 'none';

  const shadow = host.attachShadow({ mode: 'open' });
  const accent = message.status === 'success' ? '#16A34A' : '#D97706';

  const style = document.createElement('style');
  style.textContent = \`
    .toast {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #0F172A;
      color: #F8FAFC;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 10px;
      padding: 12px 16px;
      min-width: 260px;
      max-width: 360px;
      box-shadow: 0 12px 30px rgba(15, 23, 42, 0.25);
      display: flex;
      align-items: flex-start;
      gap: 10px;
      opacity: 0;
      transform: translateY(8px);
      transition: opacity 180ms ease, transform 180ms ease;
    }
    .toast.visible {
      opacity: 1;
      transform: translateY(0);
    }
    .icon {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: \${accent};
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .title {
      font-size: 13px;
      font-weight: 600;
      line-height: 1.3;
    }
    .detail {
      font-size: 12px;
      color: #CBD5E1;
      margin-top: 2px;
      line-height: 1.35;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 295px;
    }
  \`;

  const card = document.createElement('div');
  card.className = 'toast';

  const icon = document.createElement('div');
  icon.className = 'icon';
  icon.textContent = message.status === 'success' ? '✓' : '!';

  const content = document.createElement('div');
  const title = document.createElement('div');
  title.className = 'title';
  title.textContent = message.title;
  const detail = document.createElement('div');
  detail.className = 'detail';
  detail.textContent = message.detail;

  content.appendChild(title);
  content.appendChild(detail);
  card.appendChild(icon);
  card.appendChild(content);

  shadow.appendChild(style);
  shadow.appendChild(card);
  document.documentElement.appendChild(host);

  requestAnimationFrame(() => card.classList.add('visible'));

  setTimeout(() => {
    card.classList.remove('visible');
    setTimeout(() => host.remove(), 220);
  }, 3200);
}
`;

  const optionsHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>WebSaver One-Click Auto-Fill — Settings</title>
    <link rel="stylesheet" href="options.css" />
  </head>
  <body>
    <main class="container">
      <header class="header">
        <h1>WebSaver Auto-Fill Settings</h1>
        <p>Configure background autofill behavior, category rules, and optional selector overrides.</p>
      </header>

      <form id="settings-form" class="card">
        <section class="section">
          <h2>Destination &amp; Background Tab</h2>
          <label class="field">
            <span>Target WebSaver URL</span>
            <input type="url" id="targetUrl" required placeholder="https://websaver.ai.studio" />
          </label>
          <div class="row">
            <label class="checkbox">
              <input type="checkbox" id="autoCloseTab" />
              <span>Automatically close background tab after saving</span>
            </label>
            <label class="field compact">
              <span>Auto-close delay (ms)</span>
              <input type="number" id="autoCloseDelayMs" min="800" max="15000" step="100" />
            </label>
          </div>
          <label class="checkbox">
            <input type="checkbox" id="showInPageToast" />
            <span>Show brief confirmation toast on the active webpage</span>
          </label>
        </section>

        <section class="section">
          <h2>Category &amp; Goal Defaults</h2>
          <div class="grid-2">
            <label class="field">
              <span>Default fallback category</span>
              <input type="text" id="defaultCategory" placeholder="Reference" />
            </label>
            <label class="field">
              <span>Goal template ({{topic}}, {{title}}, {{domain}}, {{category}})</span>
              <input type="text" id="goalTemplate" placeholder="Researching {{topic}} on {{domain}}" />
            </label>
          </div>
        </section>

        <section class="section">
          <h2>Optional CSS Selector Overrides</h2>
          <p class="hint">Leave blank to use automatic semantic label matching for WebSaver form fields.</p>
          <div class="grid-2">
            <label class="field">
              <span>Web link URL selector</span>
              <input type="text" id="selUrl" placeholder="Auto-detect" />
            </label>
            <label class="field">
              <span>Website Name/title selector</span>
              <input type="text" id="selTitle" placeholder="Auto-detect" />
            </label>
            <label class="field">
              <span>Category selector</span>
              <input type="text" id="selCategory" placeholder="Auto-detect" />
            </label>
            <label class="field">
              <span>Website Description selector</span>
              <input type="text" id="selDescription" placeholder="Auto-detect" />
            </label>
            <label class="field">
              <span>What I was doing / my goal selector</span>
              <input type="text" id="selGoal" placeholder="Auto-detect" />
            </label>
            <label class="field">
              <span>Save website link button selector</span>
              <input type="text" id="selSubmit" placeholder="Auto-detect" />
            </label>
          </div>
        </section>

        <footer class="actions">
          <button type="submit" class="btn-primary">Save Settings</button>
          <span id="status" class="status" aria-live="polite"></span>
        </footer>
      </form>
    </main>
    <script src="options.js"></script>
  </body>
</html>
`;

  const optionsCss = `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #F8FAFC;
  color: #0F172A;
  line-height: 1.5;
}

.container {
  max-width: 760px;
  margin: 40px auto;
  padding: 0 20px;
}

.header h1 {
  margin: 0 0 6px;
  font-size: 24px;
  font-weight: 700;
}

.header p {
  margin: 0 0 24px;
  color: #475569;
  font-size: 14px;
}

.card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 12px;
  padding: 24px;
}

.section {
  padding-bottom: 20px;
  margin-bottom: 20px;
  border-bottom: 1px solid #E2E8F0;
}

.section:last-of-type {
  border-bottom: none;
  margin-bottom: 12px;
  padding-bottom: 8px;
}

.section h2 {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.hint {
  margin: -6px 0 12px;
  font-size: 13px;
  color: #64748B;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}

.field span {
  font-size: 13px;
  font-weight: 500;
  color: #334155;
}

.field input {
  padding: 9px 12px;
  border: 1px solid #CBD5E1;
  border-radius: 8px;
  font-size: 14px;
  color: #0F172A;
}

.field input:focus {
  outline: 2px solid #2563EB;
  outline-offset: 1px;
  border-color: #2563EB;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.compact {
  max-width: 180px;
}

.checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #1E293B;
  cursor: pointer;
}

.actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.btn-primary {
  background: #2563EB;
  color: #FFFFFF;
  border: none;
  border-radius: 8px;
  padding: 10px 18px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary:hover {
  background: #1D4ED8;
}

.status {
  font-size: 13px;
  font-weight: 500;
  color: #16A34A;
}
`;

  const optionsJs = `document.addEventListener('DOMContentLoaded', async () => {
  const stored = await chrome.storage.sync.get(null);
  const overrides = stored.selectorOverrides || {};

  document.getElementById('targetUrl').value = stored.targetUrl || 'https://websaver.ai.studio';
  document.getElementById('autoCloseTab').checked = stored.autoCloseTab !== false;
  document.getElementById('autoCloseDelayMs').value = stored.autoCloseDelayMs || 2500;
  document.getElementById('showInPageToast').checked = stored.showInPageToast !== false;
  document.getElementById('defaultCategory').value = stored.defaultCategory || 'Reference';
  document.getElementById('goalTemplate').value =
    stored.goalTemplate || 'Researching {{topic}} on {{domain}}';

  document.getElementById('selUrl').value = overrides.url || '';
  document.getElementById('selTitle').value = overrides.title || '';
  document.getElementById('selCategory').value = overrides.category || '';
  document.getElementById('selDescription').value = overrides.description || '';
  document.getElementById('selGoal').value = overrides.goal || '';
  document.getElementById('selSubmit').value = overrides.submitButton || '';

  document.getElementById('settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await chrome.storage.sync.set({
      targetUrl: document.getElementById('targetUrl').value.trim() || 'https://websaver.ai.studio',
      autoCloseTab: document.getElementById('autoCloseTab').checked,
      autoCloseDelayMs: Number(document.getElementById('autoCloseDelayMs').value) || 2500,
      showInPageToast: document.getElementById('showInPageToast').checked,
      defaultCategory: document.getElementById('defaultCategory').value.trim() || 'Reference',
      goalTemplate: document.getElementById('goalTemplate').value.trim() || 'Researching {{topic}} on {{domain}}',
      selectorOverrides: {
        url: document.getElementById('selUrl').value.trim(),
        title: document.getElementById('selTitle').value.trim(),
        category: document.getElementById('selCategory').value.trim(),
        description: document.getElementById('selDescription').value.trim(),
        goal: document.getElementById('selGoal').value.trim(),
        submitButton: document.getElementById('selSubmit').value.trim(),
      },
    });

    const status = document.getElementById('status');
    status.textContent = 'Settings saved.';
    setTimeout(() => {
      status.textContent = '';
    }, 2500);
  });
});
`;

  const readmeMd = `# WebSaver One-Click Auto-Fill (Chrome Extension)

A Manifest V3 Google Chrome extension that captures the active webpage's URL, Website Name/Title, and metadata description, infers the Category and "What I was doing / my goal", opens \`${config.targetUrl}\` silently in a background tab, autofills all 5 fields, and clicks **Save website link** automatically.

## Install in Google Chrome

1. Unzip this folder onto your computer.
2. Open Google Chrome and navigate to \`chrome://extensions\`.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the unzipped folder containing \`manifest.json\`.
5. Pin **WebSaver One-Click Auto-Fill** to your Chrome toolbar.

## How to Use

- Visit any webpage and click the **WebSaver** extension icon (or press \`Alt+Shift+S\`).
- The extension badge displays \`...\` while extracting page metadata and submitting the form in the background, then turns green (\`✓\`) once saved.
- Highlight any passage on a webpage before clicking the icon to include it directly in **"What I was doing / my goal"**.
- Right-click the extension icon and choose **Options** to customize the target URL, auto-close delay, goal template, or CSS selector overrides.
`;

  return [
    {
      path: 'manifest.json',
      language: 'json',
      description: 'Manifest V3 declaration, permissions, host access, and keyboard shortcut',
      content: manifestJson,
    },
    {
      path: 'background.js',
      language: 'javascript',
      description: 'Service worker orchestrating metadata extraction, background tab autofill, and save click',
      content: backgroundJs,
    },
    {
      path: 'options.html',
      language: 'html',
      description: 'Extension settings page for target URL, defaults, and selector overrides',
      content: optionsHtml,
    },
    {
      path: 'options.js',
      language: 'javascript',
      description: 'Chrome storage sync bindings for the extension settings page',
      content: optionsJs,
    },
    {
      path: 'options.css',
      language: 'css',
      description: 'Clean styling for the Chrome extension options page',
      content: optionsCss,
    },
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Quick-start installation and usage documentation',
      content: readmeMd,
    },
  ];
}
