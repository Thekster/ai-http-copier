# Privacy Policy

AI HTTP Copier is a local-only developer tool.

The extension reads HTTP request and response data that is already visible to the user in the browser DevTools Network panel.

The extension does not:
- transmit data to external servers
- collect analytics
- store browsing history
- sell or share data
- use remote code
- call any AI provider

Data is copied to the clipboard only when the user clicks "Copy for AI", "Copy cURL", "Copy request only", or "Copy response only".

The extension stores copy-section preferences locally in the extension page's `localStorage`. It does not store captured request history after DevTools is closed.

Sensitive headers such as Authorization, Cookie, Set-Cookie, and X-API-Key are redacted by default. Token query params and common secret fields in request and response bodies are also redacted on a best-effort basis.

Users should review copied output before sharing it with external tools or services.
