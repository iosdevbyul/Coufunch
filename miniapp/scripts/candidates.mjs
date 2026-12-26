import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  readFileSync,
  readdirSync,
  renameSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";
import { env } from "node:process";
import { AITReader } from "@apps-in-toss/ait-format";

const release = JSON.parse(readFileSync("release.json"));
assert.equal(release.status, "test-candidate");
assert.equal(release.legalApproval, "pending");
assert.equal(release.productionAds, false);
assert.equal(release.appName, "coufunch");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const commit = git("rev-parse", "HEAD");
function checkTree() {
  assert.equal(
    git("status", "--porcelain", "--", "."),
    "",
    "Commit MiniApp changes first",
  );
  assert.equal(git("rev-parse", "HEAD"), commit);
}

function build(qa) {
  const options = {
    stdio: "inherit",
    env: {
      ...env,
      NODE_ENV: "production",
      VITE_ADS_ENABLED: qa ? "true" : "false",
      VITE_ADS_MODE: qa ? "test" : "disabled",
      VITE_ADS_HOME_GROUP: "",
      VITE_ADS_INCOME_GROUP: "",
      VITE_ADS_LIVE_APPROVED: "false",
    },
  };
  if (qa) {
    execFileSync("npm", ["run", "build", "--", "--mode", "ad-test"], options);
    execFileSync("npm", ["exec", "--", "ait", "build"], options);
    renameSync("coufunch.ait", "coufunch-ad-test.ait");
  } else {
    execFileSync("npm", ["run", "bundle"], options);
  }
}

async function candidate(qa) {
  checkTree();
  build(qa);
  const file = qa ? "coufunch-ad-test.ait" : "coufunch.ait";
  const bytes = readFileSync(file);
  const reader = AITReader.fromBuffer(bytes);
  const read = async (name) => Buffer.from(await reader.readEntry(name));
  const meta = JSON.parse(await read("bundle.json"));
  const pkg = JSON.parse(await read("project-package.json"));
  assert.equal(reader.appName, release.appName);
  assert(reader.deploymentId);
  assert.equal(reader.deploymentId, meta.deploymentId);
  assert.equal(meta.sdk.name, "@apps-in-toss/web-framework");
  assert.equal(meta.config.appName, release.appName);
  assert.deepEqual(meta.config.permissions, []);
  assert.equal(meta.config.navigationBar.withTitle, true);
  assert.deepEqual(reader.permissions, []);
  assert.equal(
    meta.sdk.version,
    pkg.dependencies["@apps-in-toss/web-framework"],
  );
  assert.equal(pkg.version, JSON.parse(readFileSync("package.json")).version);
  const assets = readdirSync("dist", { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map(
      (item) => item.parentPath.replace(/^dist/, "sources") + "/" + item.name,
    );
  assert.deepEqual(
    reader.listEntries().sort(),
    [...assets, "bundle.json", "project-package.json"].sort(),
  );
  let total = 0;
  let js = "";
  for (const name of reader.listEntries()) {
    const data = await read(name);
    total += data.length;
    if (!name.startsWith("sources/")) continue;
    assert.match(name, /^sources\/(index\.html|assets\/[^/]+\.(css|js))$/);
    assert(data.equals(readFileSync(name.replace(/^sources/, "dist"))), name);
    if (name.endsWith(".js")) js += data.toString();
  }
  assert(total <= 100_000_000);
  assert.match(
    (await read("sources/index.html")).toString(),
    /<title>쿠뻔치<\/title>/,
  );
  for (const value of [
    release.koreanName,
    release.englishName,
    release.publicCreator,
    release.supportEmail,
    release.subtitle,
  ]) {
    assert(js.includes(value), "Missing public service information");
  }
  assert.equal(js.includes("비공개 테스트 버전"), qa);
  assert(js.includes("coufunch.payroll."));
  if (!qa) assert(!js.includes("VITE_ADS_"));
  assert.doesNotMatch(
    js,
    /@apps-in-toss\/devtools|예시 물류센터|검토용 · 시행 전|MemoryStore|BEGIN PRIVATE KEY/,
  );
  const groups = [...new Set(js.match(/ait-ad-test-[\w-]+/g))];
  assert.deepEqual(groups, qa ? ["ait-ad-test-banner-id"] : []);
  assert.equal(js.includes("[banner]"), qa);
  checkTree();
  return {
    ...release,
    commit,
    file,
    bytes: bytes.length,
    unpacked: total,
    version: pkg.version,
    sdk: meta.sdk.version,
    deploymentId: reader.deploymentId,
    mode: qa ? "ad-test" : "production",
    ads: qa ? groups[0] : "disabled",
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

const privateQA = await candidate(true);
const standard = await candidate(false);
assert.notEqual(privateQA.deploymentId, standard.deploymentId);
const manifest = JSON.stringify([standard, privateQA], null, 2);
mkdirSync("release.local", { recursive: true });
writeFileSync("release.local/candidates.json", manifest + "\n");
console.log(manifest);
