import fs from "node:fs";
import path from "node:path";

const target = process.argv[2];

if (!["chrome", "firefox"].includes(target)) {
  console.error("Usage: node scripts/build.js chrome|firefox");
  process.exit(1);
}

const root = process.cwd();
const outDir = path.join(root, "dist", target);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

copyDir(path.join(root, "src"), outDir);

const manifestSource = path.join(root, "manifests", `manifest.${target}.json`);
const manifestTarget = path.join(outDir, "manifest.json");

fs.copyFileSync(manifestSource, manifestTarget);

console.log(`Built ${target} extension to ${outDir}`);

function copyDir(source, target) {
  fs.mkdirSync(target, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);

    if (entry.isDirectory()) {
      copyDir(sourcePath, targetPath);
    } else {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}