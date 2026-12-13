import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { isIPv4 } from "node:net";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const [previewFlag, previewUrl, ...extraArgs] = process.argv.slice(2);
if (previewFlag && (previewFlag !== "--preview" || !previewUrl || extraArgs.length)) {
  throw new Error("Uso: node scripts/build-webos-tv.mjs [--preview http://IP-PRIVADA:PUERTO]");
}

const origin = new URL(previewUrl ?? "https://djcarlosjimenez.com.mx");
if (previewFlag) {
  const [first, second] = origin.hostname.split(".").map(Number);
  const privateIp = isIPv4(origin.hostname) && (
    first === 10 || (first === 192 && second === 168) || (first === 172 && second >= 16 && second <= 31)
  );
  if (origin.protocol !== "http:" || !privateIp || origin.href !== origin.origin + "/") {
    throw new Error("Usa únicamente el origen HTTP privado del servidor de prueba.");
  }
}
const catalog = new URL(previewFlag ? "/DJCarlosJimenez/tv" : "/tv", origin);
catalog.searchParams.set("tvApp", "1");
catalog.searchParams.set("platform", "webos");

const packageDir = new URL("outputs/tv-packages/webos/", root);
const appDir = new URL(previewFlag ? "local/" : "release/", packageDir);
await mkdir(appDir, { recursive: true });

const appInfo = JSON.parse(await readFile(new URL("tv/webos/appinfo.json", root), "utf8"));
if (previewFlag) {
  appInfo.id += ".preview";
  appInfo.title = "DJ Carlos TV · Prueba";
}
const page = await readFile(new URL("tv/webos/index.html", root), "utf8");
const logo = fileURLToPath(new URL("public/artist/dj-carlos-jimenez/icon-512.png", root));

await Promise.all([
  writeFile(new URL("appinfo.json", appDir), JSON.stringify(appInfo, null, 2) + "\n"),
  writeFile(new URL("index.html", appDir), page.replaceAll("__TV_URL__", catalog.href.replaceAll("&", "&amp;"))),
  sharp(logo).resize(80, 80).png().toFile(fileURLToPath(new URL("icon.png", appDir))),
  sharp(logo).resize(130, 130).png().toFile(fileURLToPath(new URL("large-icon.png", appDir))),
]);

const packager = process.env.DJ_CARLOS_WEBOS_PACKAGER ||
  fileURLToPath(new URL("outputs/tv-tools/node_modules/@webos-tools/cli/bin/ares-package.js", root));
await readFile(packager).catch(() => {
  throw new Error("Instala el CLI con npm install --prefix outputs/tv-tools --no-save --ignore-scripts @webos-tools/cli@3.2.6");
});
execFileSync(process.execPath, [packager, "-o", fileURLToPath(packageDir), fileURLToPath(appDir)], { stdio: "inherit" });
