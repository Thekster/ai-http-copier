const ext = globalThis.browser ?? globalThis.chrome;

ext.devtools.panels.create(
  "AI HTTP",
  "",
  "../panel/panel.html"
);