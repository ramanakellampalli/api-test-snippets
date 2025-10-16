// background.js
const MAX_HISTORY = 100;
const STORAGE_KEY = 'requests_history';

// temporary map to assemble data from multiple events
const partial = new Map();

// utility: push to chrome.storage.local
async function pushEntry(entry) {
  const obj = await chrome.storage.local.get(STORAGE_KEY);
  const list = obj[STORAGE_KEY] || [];
  list.unshift(entry);
  if (list.length > MAX_HISTORY) list.length = MAX_HISTORY;
  await chrome.storage.local.set({ [STORAGE_KEY]: list });
}

// try to extract text from requestBody.raw bytes
function decodeRequestBody(requestBody) {
  if (!requestBody) return null;

  // formData (if available)
  if (requestBody.formData) {
    return { formData: requestBody.formData };
  }

  // raw bytes
  if (requestBody.raw && requestBody.raw.length) {
    try {
      const parts = requestBody.raw.map(r => {
        if (r.bytes) {
          const uint8 = new Uint8Array(r.bytes);
          const decoder = new TextDecoder('utf-8');
          return decoder.decode(uint8);
        }
        return '';
      });
      const text = parts.join('');
      try { return JSON.parse(text); } catch (e) { return text; }
    } catch (e) {
      return null;
    }
  }

  return null;
}

// serialize headers array -> object
function headersArrayToObject(arr = []) {
  const h = {};
  for (const item of arr) {
    if (!item || !item.name) continue;
    const name = item.name;
    const val = item.value || '';
    if (h[name]) h[name] = `${h[name]}, ${val}`;
    else h[name] = val;
  }
  return h;
}

// build final entry and persist
async function finalizeEntry(requestId, finalDetails = {}) {
  const collected = partial.get(requestId) || {};
  const merged = {
    id: requestId,
    time: new Date().toISOString(),
    url: finalDetails.url || (collected.details && collected.details.url),
    method: finalDetails.method || (collected.details && collected.details.method),
    statusCode: finalDetails.statusCode || null,
    headers: headersArrayToObject(collected.requestHeaders),
    requestBodyRaw: null,
    requestBodyForm: null,
    tabId: collected.details?.tabId || -1
  };

  const bodyDecoded = decodeRequestBody(collected.requestBody);
  if (bodyDecoded && typeof bodyDecoded === 'object' && !Array.isArray(bodyDecoded)) {
    if (bodyDecoded.formData) merged.requestBodyForm = bodyDecoded.formData;
    else merged.requestBodyRaw = bodyDecoded;
  } else if (bodyDecoded) {
    merged.requestBodyRaw = bodyDecoded;
  }

  await pushEntry(merged);

  // MV3-safe sendMessage
  chrome.runtime.sendMessage({ type: 'new-request', request: merged }, () => {
    if (chrome.runtime.lastError) return; // popup not open, ignore
  });

  partial.delete(requestId);
}


// Listen to onBeforeRequest to capture requestBody
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!details.url.startsWith('http')) return;
    const prev = partial.get(details.requestId) || {};
    prev.requestBody = details.requestBody || null;
    prev.details = details;
    partial.set(details.requestId, prev);
  },
  { urls: ["<all_urls>"] },
  ["requestBody"]
);

// Listen to onBeforeSendHeaders to capture request headers
chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    if (!details.url.startsWith('http')) return;
    const prev = partial.get(details.requestId) || {};
    prev.requestHeaders = details.requestHeaders || [];
    prev.details = details;
    partial.set(details.requestId, prev);
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders", "extraHeaders"]
);

// onCompleted -> assemble and persist
chrome.webRequest.onCompleted.addListener(
  (details) => {
    if (!details.url.startsWith('http')) return;
    finalizeEntry(details.requestId, {
      url: details.url,
      method: details.method,
      statusCode: details.statusCode
    }).catch(console.error);
  },
  { urls: ["<all_urls>"] }
);

// clean up on error/abort
chrome.webRequest.onErrorOccurred.addListener((details) => {
  partial.delete(details.requestId);
}, { urls: ["<all_urls>"] });
