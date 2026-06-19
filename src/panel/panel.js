const ext = globalThis.browser ?? globalThis.chrome;

const requestsEl = document.getElementById("requests");
const clearBtn = document.getElementById("clear");
const failedOnlyEl = document.getElementById("failedOnly");
const jsonOnlyEl = document.getElementById("jsonOnly");
const copySectionInputs = document.querySelectorAll("[data-copy-section]");

const captured = [];

const DEFAULT_COPY_SECTIONS = {
  prompt: false,
  request: true,
  requestHeaders: false,
  requestBody: true,
  response: false,
  responseHeaders: false,
  responseBody: true
};

const SENSITIVE_HEADERS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "proxy-authorization"
]);

const SENSITIVE_QUERY_KEYS = new Set([
  "token",
  "access_token",
  "refresh_token",
  "api_key",
  "apikey",
  "key",
  "secret",
  "password",
  "session",
  "jwt"
]);

initCopySectionOptions();

clearBtn?.addEventListener("click", () => {
  captured.length = 0;
  render();
});

failedOnlyEl?.addEventListener("change", render);
jsonOnlyEl?.addEventListener("change", render);

copySectionInputs.forEach((input) => {
  input.addEventListener("change", saveCopySectionOptions);
});

ext.devtools.network.onRequestFinished.addListener(async (entry) => {
  try {
    const [responseBody, responseInfo] = await getResponseContent(entry);

    const item = {
      id: createId(),
      method: entry.request?.method ?? "",
      url: entry.request?.url ?? "",
      requestHeaders: entry.request?.headers ?? [],
      requestBody: entry.request?.postData?.text ?? "",
      status: entry.response?.status ?? 0,
      statusText: entry.response?.statusText ?? "",
      responseHeaders: entry.response?.headers ?? [],
      responseBody: responseBody ?? "",
      responseInfo: responseInfo ?? "",
      mimeType: entry.response?.content?.mimeType ?? "",
      startedDateTime: entry.startedDateTime ?? ""
    };

    captured.unshift(item);

    if (captured.length > 200) {
      captured.pop();
    }

    render();
  } catch (error) {
    console.error("AI HTTP Copier failed to capture request:", error);
  }
});

function getResponseContent(entry) {
  return new Promise((resolve, reject) => {
    try {
      // Chrome-style callback API.
      const result = entry.getContent((content, encodingOrMime) => {
        resolve([content, encodingOrMime]);
      });

      // Firefox-style Promise API.
      if (result && typeof result.then === "function") {
        result.then(resolve, reject);
      }
    } catch {
      try {
        const result = entry.getContent();

        if (result && typeof result.then === "function") {
          result.then(resolve, reject);
        } else {
          resolve(["", ""]);
        }
      } catch (error) {
        reject(error);
      }
    }
  });
}

function render() {
  if (!requestsEl) return;

  removeMenu();
  requestsEl.innerHTML = "";

  const failedOnly = Boolean(failedOnlyEl?.checked);
  const jsonOnly = Boolean(jsonOnlyEl?.checked);

  const visible = captured.filter((item) => {
    if (failedOnly && item.status < 400) return false;
    if (jsonOnly && !isJsonLike(item)) return false;
    return true;
  });

  for (const item of visible) {
    const div = document.createElement("div");
    div.className = "request";

    const statusClass = item.status >= 400 ? "status error" : "status";

    div.innerHTML = `
      <div class="row">
        <span class="method">${escapeHtml(item.method)}</span>
        <span class="${statusClass}">${escapeHtml(String(item.status))}</span>
        <span class="url" title="${escapeHtml(item.url)}">${escapeHtml(sanitizeUrl(item.url))}</span>
        <button data-copy="${escapeHtml(item.id)}">Copy for AI</button>
        <button data-curl="${escapeHtml(item.id)}">Copy cURL</button>
      </div>
    `;

    div.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      showRequestMenu(event.clientX, event.clientY, item);
    });

    requestsEl.appendChild(div);
  }

  requestsEl.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const item = captured.find((x) => x.id === button.dataset.copy);
      if (!item) return;

      await copyText(formatForAi(item));
      flash(button, "Copied");
    });
  });

  requestsEl.querySelectorAll("[data-curl]").forEach((button) => {
    button.addEventListener("click", async () => {
      const item = captured.find((x) => x.id === button.dataset.curl);
      if (!item) return;

      await copyText(formatCurl(item));
      flash(button, "Copied");
    });
  });
}

function showRequestMenu(x, y, item) {
  removeMenu();

  const menu = document.createElement("div");
  menu.id = "request-menu";
  menu.innerHTML = `
    <button type="button" data-menu-action="copy-ai">Copy for AI</button>
    <button type="button" data-menu-action="copy-curl">Copy cURL</button>
    <button type="button" data-menu-action="copy-request">Copy request only</button>
    <button type="button" data-menu-action="copy-response">Copy response only</button>
  `;

  menu.style.position = "fixed";
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  menu.style.background = "#fff";
  menu.style.border = "1px solid #ddd";
  menu.style.borderRadius = "6px";
  menu.style.padding = "6px";
  menu.style.boxShadow = "0 8px 24px rgba(0,0,0,0.12)";
  menu.style.zIndex = "9999";
  menu.style.display = "flex";
  menu.style.flexDirection = "column";
  menu.style.gap = "4px";

  document.body.appendChild(menu);

  menu.querySelector('[data-menu-action="copy-ai"]').addEventListener("click", async () => {
    await copyText(formatForAi(item));
    removeMenu();
  });

  menu.querySelector('[data-menu-action="copy-curl"]').addEventListener("click", async () => {
    await copyText(formatCurl(item));
    removeMenu();
  });

  menu.querySelector('[data-menu-action="copy-request"]').addEventListener("click", async () => {
    await copyText(formatRequestOnly(item));
    removeMenu();
  });

  menu.querySelector('[data-menu-action="copy-response"]').addEventListener("click", async () => {
    await copyText(formatResponseOnly(item));
    removeMenu();
  });
}

function removeMenu() {
  document.getElementById("request-menu")?.remove();
}

document.addEventListener("click", removeMenu);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") removeMenu();
});

function formatForAi(item) {
  const options = getCopySectionOptions();
  const parts = [];

  if (options.prompt) {
    parts.push(`You are an expert HTTP/API debugging assistant.

Analyze this request and response. Look for possible problems in:
- URL and route
- HTTP method
- headers
- request body
- authentication/session issues
- validation errors
- backend/runtime errors
- response status and response body`);
  }

  if (options.request) {
    parts.push(`## Request

Method: ${item.method}
URL: ${sanitizeUrl(item.url)}`);
  }

  if (options.requestHeaders) {
    parts.push(`### Request Headers

${formatHeaders(item.requestHeaders)}`);
  }

  if (options.requestBody) {
    parts.push(`### Request Body

${formatBody(redactText(item.requestBody))}`);
  }

  if (options.response) {
    parts.push(`## Response

Status: ${item.status} ${item.statusText || ""}`);
  }

  if (options.responseHeaders) {
    parts.push(`### Response Headers

${formatHeaders(item.responseHeaders)}`);
  }

  if (options.responseBody) {
    parts.push(`### Response Body

${formatBody(redactText(item.responseBody))}`);
  }

  if (!parts.length) {
    return "No copy sections selected.";
  }

  return parts.join("\n\n");
}

function formatRequestOnly(item) {
  return `## Request

Method: ${item.method}
URL: ${sanitizeUrl(item.url)}

### Request Headers

${formatHeaders(item.requestHeaders)}

### Request Body

${formatBody(redactText(item.requestBody))}
`;
}

function formatResponseOnly(item) {
  return `## Response

Status: ${item.status} ${item.statusText || ""}

### Response Headers

${formatHeaders(item.responseHeaders)}

### Response Body

${formatBody(redactText(item.responseBody))}
`;
}

function formatCurl(item) {
  const headers = sanitizeHeaders(item.requestHeaders)
    .filter((header) => {
      const name = header.name.toLowerCase();
      return !["host", "content-length"].includes(name);
    })
    .map((header) => `  -H ${JSON.stringify(`${header.name}: ${header.value}`)}`)
    .join(" \\\n");

  const body = item.requestBody
    ? ` \\\n  --data-raw ${JSON.stringify(redactText(item.requestBody))}`
    : "";

  return `curl -X ${item.method} ${JSON.stringify(sanitizeUrl(item.url))}${
    headers ? " \\\n" + headers : ""
  }${body}`;
}

function initCopySectionOptions() {
  const saved = loadCopySectionOptions();

  copySectionInputs.forEach((input) => {
    const key = input.dataset.copySection;
    input.checked = saved[key] ?? DEFAULT_COPY_SECTIONS[key] ?? false;
  });
}

function getCopySectionOptions() {
  const options = { ...DEFAULT_COPY_SECTIONS };

  copySectionInputs.forEach((input) => {
    options[input.dataset.copySection] = input.checked;
  });

  return options;
}

function saveCopySectionOptions() {
  localStorage.setItem(
    "aiHttpCopier.copySections",
    JSON.stringify(getCopySectionOptions())
  );
}

function loadCopySectionOptions() {
  try {
    const raw = localStorage.getItem("aiHttpCopier.copySections");
    const parsed = raw ? JSON.parse(raw) : {};

    return {
      ...DEFAULT_COPY_SECTIONS,
      ...parsed
    };
  } catch {
    return { ...DEFAULT_COPY_SECTIONS };
  }
}

function sanitizeHeaders(headers) {
  return headers.map((header) => {
    const name = header.name ?? "";
    const value = header.value ?? "";

    if (SENSITIVE_HEADERS.has(name.toLowerCase())) {
      return { name, value: "[REDACTED]" };
    }

    return { name, value };
  });
}

function formatHeaders(headers) {
  const sanitized = sanitizeHeaders(headers);

  if (!sanitized.length) {
    return "_No headers captured._";
  }

  return sanitized
    .map((header) => `${header.name}: ${header.value}`)
    .join("\n");
}

function sanitizeUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);

    for (const key of Array.from(url.searchParams.keys())) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        url.searchParams.set(key, "[REDACTED]");
      }
    }

    return url.toString();
  } catch {
    return rawUrl;
  }
}

function redactText(text) {
  if (!text) return "";

  return String(text)
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/"password"\s*:\s*"[^"]*"/gi, `"password": "[REDACTED]"`)
    .replace(/"token"\s*:\s*"[^"]*"/gi, `"token": "[REDACTED]"`)
    .replace(/"access_token"\s*:\s*"[^"]*"/gi, `"access_token": "[REDACTED]"`)
    .replace(/"refresh_token"\s*:\s*"[^"]*"/gi, `"refresh_token": "[REDACTED]"`)
    .replace(/"apiKey"\s*:\s*"[^"]*"/gi, `"apiKey": "[REDACTED]"`)
    .replace(/"api_key"\s*:\s*"[^"]*"/gi, `"api_key": "[REDACTED]"`);
}

function formatBody(body) {
  if (!body || !body.trim()) {
    return "_No body captured._";
  }

  const trimmed = body.trim();

  if (looksLikeJson(trimmed)) {
    try {
      return "```json\n" + JSON.stringify(JSON.parse(trimmed), null, 2) + "\n```";
    } catch {
      return "```json\n" + trimmed + "\n```";
    }
  }

  return "```text\n" + trimmed + "\n```";
}

function looksLikeJson(value) {
  return value.startsWith("{") || value.startsWith("[");
}

function isJsonLike(item) {
  const mime = `${item.mimeType} ${item.responseInfo}`.toLowerCase();

  return (
    mime.includes("json") ||
    looksLikeJson((item.requestBody ?? "").trim()) ||
    looksLikeJson((item.responseBody ?? "").trim())
  );
}

async function copyText(text) {
  await navigator.clipboard.writeText(text);
}

function flash(button, text) {
  const original = button.textContent;
  button.textContent = text;

  setTimeout(() => {
    button.textContent = original;
  }, 1000);
}

function createId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}