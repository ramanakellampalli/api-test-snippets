// popup.js
import { toFetch, toAxios, toPython } from "../scripts/converter.js";

const STORAGE_KEY = "requests_history";

// Helper: get active tab ID
async function getActiveTabId() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs.length > 0) {
        resolve(tabs[0].id);
      } else {
        resolve(null);
      }
    });
  });
}

// Helper: pretty print JSON or fallback to string
function pretty(val) {
  if (val === null || typeof val === "undefined") return "";
  try {
    return JSON.stringify(val, null, 2);
  } catch (e) {
    return String(val);
  }
}

// Create a single request DOM card
function createRequestCard(req, index) {
  const el = document.createElement("div");
  el.className = "req-card";
  el.style =
    "border:1px solid #eee;padding:8px;border-radius:6px;margin-bottom:8px;font-size:12px;";

  const header = document.createElement("div");
  header.style = "display:flex;justify-content:space-between;gap:8px;align-items:center;";
  header.innerHTML = `<div style="font-weight:700">${req.method || "GET"} (tabId: ${req.tabId})</div><div style="font-size:11px;color:#666;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${req.url}</div>`;
  el.appendChild(header);

  // Body preview (raw or form)
  const bodySection = document.createElement("div");
  bodySection.style = "margin-top:6px;";
  if (req.requestBodyRaw || req.requestBodyForm) {
    const bTitle = document.createElement("div");
    bTitle.style = "font-weight:600;font-size:11px;margin-bottom:4px;";
    bTitle.textContent = "Request Body:";
    bodySection.appendChild(bTitle);

    const pre = document.createElement("pre");
    pre.style =
      "max-height:120px;overflow:auto;background:#fafafa;padding:6px;border-radius:4px;font-size:11px;white-space:pre-wrap;";
    if (req.requestBodyForm) {
      pre.textContent = pretty(req.requestBodyForm);
    } else if (req.requestBodyRaw) {
      pre.textContent = pretty(req.requestBodyRaw);
    } else {
      pre.textContent = "(binary / unavailable)";
    }
    bodySection.appendChild(pre);
  } else {
    const noBody = document.createElement("div");
    noBody.style = "color:#888;font-size:11px;margin-top:6px;";
    noBody.textContent = "No request body captured.";
    bodySection.appendChild(noBody);
  }
  el.appendChild(bodySection);

  // Action buttons
  const actions = document.createElement("div");
  actions.style = "display:flex;gap:6px;margin-top:8px;";
  actions.innerHTML = `
    <button data-idx="${index}" data-type="fetch">fetch</button>
    <button data-idx="${index}" data-type="axios">axios</button>
    <button data-idx="${index}" data-type="python">python</button>
    <button data-idx="${index}" data-type="copy-url">Copy URL</button>
  `;
  el.appendChild(actions);

  return el;
}

// Render requests for active tab
async function loadRequests() {
  const container = document.getElementById("requests");
  container.innerHTML = "";

  const obj = await chrome.storage.local.get(STORAGE_KEY);
  const requests = obj[STORAGE_KEY] || [];

  const activeTabId = await getActiveTabId();

  const filteredRequests = requests.filter(r => r.tabId === activeTabId);

  if (!filteredRequests.length) {
    container.innerHTML = `<div style="color:#666;font-size:12px;">No captured requests for this tab yet. Trigger some requests in the active tab.</div>`;
    return;
  }

  filteredRequests.slice(0, 50).forEach((r, i) => {
    const card = createRequestCard(r, i);
    container.appendChild(card);
  });
}

// Generate snippet for a given request object
function generateSnippet(req, lang) {
  const base = {
    url: req.url,
    method: (req.method || "GET").toUpperCase(),
    headers: req.headers || {},
    body: null
  };

  if (req.requestBodyRaw) base.body = req.requestBodyRaw;
  else if (req.requestBodyForm) base.body = req.requestBodyForm;

  switch (lang) {
    case "fetch": return toFetch(base);
    case "axios": return toAxios(base);
    case "python": return toPython(base);
    default: return toFetch(base);
  }
}

// click handlers (event delegation)
document.addEventListener("click", async (ev) => {
  const btn = ev.target.closest("button");
  if (!btn) return;

  const idx = btn.dataset.idx;
  const type = btn.dataset.type;

  const obj = await chrome.storage.local.get(STORAGE_KEY);
  const requests = obj[STORAGE_KEY] || [];
  const activeTabId = await getActiveTabId();
  const filteredRequests = requests.filter(r => r.tabId === activeTabId);
  const req = filteredRequests[idx];
  if (!req) return;

  if (type === "fetch" || type === "axios" || type === "python") {
    const snippetLang = type === "python" ? "python" : type;
    const snippetText = generateSnippet(req, snippetLang);
    document.getElementById("snippet").textContent = snippetText;
    document.getElementById("snippetLang").value = snippetLang;
  } else if (type === "copy-url") {
    await navigator.clipboard.writeText(req.url);
    btn.textContent = "Copied!";
    setTimeout(() => btn.textContent = "Copy URL", 1000);
  }
});

// Copy snippet button
document.getElementById("copySnippetBtn").addEventListener("click", async () => {
  const snippet = document.getElementById("snippet").textContent || "";
  if (!snippet) return;
  await navigator.clipboard.writeText(snippet);
  const b = document.getElementById("copySnippetBtn");
  const prev = b.textContent;
  b.textContent = "Copied!";
  setTimeout(() => b.textContent = prev, 1000);
});

// Change snippet language dropdown
document.getElementById("snippetLang").addEventListener("change", async (ev) => {
  const lang = ev.target.value;
  const currentSnippet = document.getElementById("snippet").textContent || "";
  if (!currentSnippet) return;

  const obj = await chrome.storage.local.get(STORAGE_KEY);
  const requests = obj[STORAGE_KEY] || [];
  const activeTabId = await getActiveTabId();
  const filteredRequests = requests.filter(r => r.tabId === activeTabId);

  const firstBtn = document.querySelector('button[data-type="fetch"]');
  if (!firstBtn) return;

  const idx = firstBtn.dataset.idx;
  const req = filteredRequests[idx];
  if (!req) return;

  document.getElementById("snippet").textContent = generateSnippet(req, lang);
});

// Listen for new requests
chrome.runtime.onMessage.addListener(async (msg) => {
  if (msg?.type === "new-request") {
    const activeTabId = await getActiveTabId();
    if (msg.request.tabId === activeTabId) {
      loadRequests();
    }
  }
});

// initial load
loadRequests();
