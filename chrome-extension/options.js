document.addEventListener('DOMContentLoaded', async () => {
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
