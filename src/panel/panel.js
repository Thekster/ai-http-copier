const ext = globalThis.browser ?? globalThis.chrome;

const requestsEl = document.getElementById("requests");
const clearBtn = document.getElementById("clear");
const failedOnlyEl = document.getElementById("failedOnly");
const jsonOnlyEl = document.getElementById("jsonOnly");

const captured = [];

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

clearBtn.addEventListener("click", () => {
  captured.length = 0;
  render();
});

failedOnlyEl.addEventListener("change", render);
jsonOnlyEl.addEventListener("change", render);

ext.devtools.network.onRequestFinished.addListener(async (entry) => {
  try {
    const [responseBody, responseInfo] = await getResponseContent(entry);

    const item = {
      id: crypto.randomUUID(),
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
      // Chrome-style callback API
      const result = entry.getContent((content, encodingOrMime) => {
        resolve([content, encodingOrMime]);
      });

      // Firefox-style Promise API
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
  requestsEl.innerHTML = "";

  const failedOnly = failedOnlyEl.checked;
  const jsonOnly = jsonOnlyEl.checked;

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
        <button data-copy="${item.id}">Copy for AI</button>
        <button data-curl="${item.id}">Copy cURL</button>
      </div>
    `;

    requestsEl.appendChild(div);
  }

  requestsEl.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const item = captured.find((x) => x.id === button.dataset.copy);
      if (!item) return;

      await navigator.clipboard.writeText(formatForAi(item));
      flash(button, "Copied");
    });
  });

  requestsEl.querySelectorAll("[data-curl]").forEach((button) => {
    button.addEventListener("click", async () => {
      const item = captured.find((x) => x.id === button.dataset.curl);
      if (!item) return;

      await navigator.clipboard.writeText(formatCurl(item));
      flash(button, "Copied");
    });
  });
}

function formatForAi(item) {
  return `You are an expert HTTP/API debugging assistant.

Analyze this request and response. Look for possible problems in:
- URL and route
- HTTP method
- headers
- request body
- authentication/session issues
- validation errors
- backend/runtime errors
- response status and response body

## Request

Method: ${item.method}
URL: ${sanitizeUrl(item.url)}

### Request Headers
${formatHeaders(item.requestHeaders)}

### Request Body
${formatBody(redactText(item.requestBody))}

## Response

Status: ${item.status} ${item.statusText || ""}

### Response Headers
${formatHeaders(item.responseHeaders)}

### Response Body
${formatBody(redactText(item.responseBody))}
`;
}

function formatCurl(item) {
  const headers = sanitizeHeaders(item.requestHeaders)
    .filter((h) => !["host", "content-length"].includes(h.name.toLowerCase()))
    .map((h) => `  -H ${JSON.stringify(`${h.name}: ${h.value}`)}`)
    .join(" \\\n");

  const body = item.requestBody
    ? ` \\\n  --data-raw ${JSON.stringify(redactText(item.requestBody))}`
    : "";

  return `curl -X ${item.method} ${JSON.stringify(sanitizeUrl(item.url))}${
    headers ? " \\\n" + headers : ""
  }${body}`;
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
    looksLikeJson(item.requestBody.trim()) ||
    looksLikeJson(item.responseBody.trim())
  );
}

function flash(button, text) {
  const original = button.textContent;
  button.textContent = text;
  setTimeout(() => {
    button.textContent = original;
  }, 1000);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}