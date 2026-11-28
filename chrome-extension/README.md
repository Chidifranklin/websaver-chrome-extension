# WebSaver One-Click Auto-Fill (Chrome Extension)

A Manifest V3 Google Chrome extension that captures the active webpage's URL, Website Name/Title, and metadata description, infers the Category and "What I was doing / my goal", opens `https://websaver.ai.studio` silently in a background tab, autofills all 5 fields, and clicks **Save website link** automatically.

## Install in Google Chrome

1. Unzip this folder onto your computer.
2. Open Google Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the unzipped folder containing `manifest.json`.
5. Pin **WebSaver One-Click Auto-Fill** to your Chrome toolbar.

## How to Use

- Visit any webpage and click the **WebSaver** extension icon (or press `Alt+Shift+S`).
- The extension badge displays `...` while extracting page metadata and submitting the form in the background, then turns green (`✓`) once saved.
- Highlight any passage on a webpage before clicking the icon to include it directly in **"What I was doing / my goal"**.
- Right-click the extension icon and choose **Options** to customize the target URL, auto-close delay, goal template, or CSS selector overrides.
