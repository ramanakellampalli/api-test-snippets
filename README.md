# API Test Snippets

Chrome extension to capture API requests from the active tab and generate code snippets for **fetch**, **axios**, and **Python `requests`**.

---

## Features

- Capture API requests from the **currently active tab**.
- Store recent requests locally (up to **100 entries**).
- Generate ready-to-use code snippets:
  - JavaScript **fetch**
  - JavaScript **axios**
  - Python **requests**
- Copy URLs and snippets to clipboard.
- Live updates in the popup for active tab requests.

---

## Installation (Development)

1. Clone the repo:
```bash
git clone https://github.com/yourusername/api-test-snippets.git
cd api-test-snippets
```

2. Load the extension in Chrome:
   1. Go to `chrome://extensions/`
   2. Enable **Developer mode**
   3. Click **Load unpacked** and select this folder

3. The extension icon should appear in your toolbar.

---

## Usage

1. Open a tab with any website that makes API requests.
2. Click the extension icon to open the popup.
3. The popup will show **requests from the active tab only**.
4. Click buttons to generate **fetch**, **axios**, or **Python** snippets.
5. Copy snippets or URLs using the provided buttons.

---

## File Structure

```
api-test-snippets/
├─ background.js       # Captures requests & stores them safely
├─ popup.js            # Shows active tab requests and snippets
├─ scripts/
│  └─ converter.js     # Converts request data to code snippets
├─ icons/              # Extension icons
├─ manifest.json       # Extension configuration (MV3)
└─ README.md           # This file
```

---

## Technical Notes

- **Manifest Version 3** (MV3) compatible.
- Background is a **service worker**.
- Requests are stored with:
  - URL
  - Method
  - Status code
  - Request headers
  - Request body (raw or form data)
  - `tabId` to filter by active tab
- `chrome.runtime.sendMessage` calls are **MV3-safe**, wrapped with `lastError` checks to prevent errors when popup is closed.

---

## Contributing

1. Fork the repo
2. Make your changes
3. Submit a pull request
