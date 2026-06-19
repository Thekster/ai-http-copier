# AI HTTP Copier

AI HTTP Copier is a browser DevTools extension that copies HTTP request and response details in an AI-friendly debugging format.

## What it does

- Adds an "AI HTTP" panel to browser DevTools
- Captures requests visible in the DevTools Network panel
- Lets users copy formatted request and response context
- Lets users copy cURL for captured requests
- Filters failed requests and JSON-like requests
- Lets users choose which sections are included in "Copy for AI"
- Reloads the inspected page from the panel
- Redacts sensitive headers, token query params, and common secret fields by default

## What it does not do

- Does not send data to any server
- Does not call OpenAI, Claude, Gemini, or any other AI provider
- Does not collect analytics
- Does not sell or share data
- Does not use remote code
- Does not store captured request history after DevTools is closed

## Privacy model

Request data stays inside the DevTools panel unless the user clicks a copy button.

The extension stores copy-section preferences locally in the extension page's `localStorage`. It does not store captured request history.

Redaction is best effort. Users should review copied output before sharing it with external tools or services.
