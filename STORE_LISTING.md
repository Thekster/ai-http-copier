# Store listing

## Package files

- Chrome Web Store: `artifacts/ai-http-copier-chrome.zip`
- Firefox AMO: `artifacts/ai_http_copier-0.1.0.zip`

## Name

AI HTTP Copier

## Short summary

Copy sanitized HTTP request and response details from DevTools for AI-assisted debugging.

## Description

AI HTTP Copier adds an "AI HTTP" panel to browser DevTools. It captures requests visible in the Network panel and formats selected request and response details for debugging with AI tools.

Features:
- Copy an AI-friendly request and response summary
- Copy cURL for a captured request
- Filter failed requests and JSON requests
- Choose which sections to include in the copied payload
- Reload the inspected page from the panel
- Redact sensitive headers, token query params, and common secret fields

Privacy:
- No external servers
- No analytics
- No tracking
- No remote code
- No AI provider calls
- Request data stays local and is copied only when you click a copy button
- Copy-section preferences are stored locally only

## Category

Developer Tools

## Website

https://github.com/Thekster/ai-http-copier

## Support URL

https://github.com/Thekster/ai-http-copier/issues

## Privacy policy

Use `PRIVACY.md` contents, or host it at:

https://github.com/Thekster/ai-http-copier/blob/main/PRIVACY.md

## Review notes

AI HTTP Copier is a local-only DevTools extension.

It does not transmit data, collect analytics, use remote code, or call any AI provider. It only reads request and response data already visible in the browser DevTools Network panel. Data is copied to the clipboard only when the user clicks "Copy for AI", "Copy cURL", "Copy request only", or "Copy response only".

The extension stores copy-section preferences locally in the extension page's localStorage. It does not store captured request history after DevTools is closed.

To test:
1. Install the extension.
2. Open DevTools.
3. Open the Network panel once.
4. Open the AI HTTP panel.
5. Click "Reload page" or trigger requests on the inspected page.
6. Use "Copy for AI" or "Copy cURL" on captured rows.

No account, server, API key, or external service is required.

The submitted extension files are readable source files copied from `src/` into `dist/` by `scripts/build.js`; no minification or obfuscation is used.

## Permissions justification

`clipboardWrite`: required so the user can copy formatted request details and cURL commands from the DevTools panel.

## Chrome data usage answers

- Personally identifiable information: no
- Health information: no
- Financial and payment information: no
- Authentication information: no collection
- Personal communications: no
- Location: no
- Web history: no collection
- User activity: no collection
- Website content: no collection or transmission

The extension processes DevTools Network request data locally only to display and copy it at the user's command. No request data is transmitted off-device by the extension.

## Firefox source code question

Answer "No" if asked whether source code needs to be submitted separately. The package contains readable JavaScript, HTML, CSS, and manifest files. No generated, minified, obfuscated, or bundled code is submitted.

## Screenshot checklist

Recommended screenshot size: `1280x800`.

Suggested screenshots:
1. DevTools AI HTTP panel with captured requests.
2. Copy payload controls and filters visible.
3. Context menu showing copy modes.
4. Empty state with Reload page button visible.
