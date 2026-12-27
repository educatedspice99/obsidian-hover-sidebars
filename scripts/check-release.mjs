import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
const manifest = JSON.parse(read("manifest.json"));
const versions = JSON.parse(read("versions.json"));
const { version, minAppVersion } = manifest;
const errors = [];

if (!/^0\.\d+\.\d+$/.test(version)) errors.push("Beta versions use plain 0.x.y.");
if ([pkg.version, lock.version, lock.packages[""].version].some(value => value !== version)) {
  errors.push("Manifest, package, and lockfile versions differ.");
}
if (!read("CHANGELOG.md").includes(`## ${version} — beta`)) errors.push("The current beta changelog entry is missing.");
if (!read("README.md").includes(`\`${version}\` beta`)) errors.push("The README beta status is out of date.");

const compareVersions = (a, b) => {
  const [majorA, minorA, patchA] = a.split(".").map(Number);
  const [majorB, minorB, patchB] = b.split(".").map(Number);
  return majorA - majorB || minorA - minorB || patchA - patchB;
};
const latest = Object.keys(versions).sort(compareVersions).at(-1);
if (!latest || compareVersions(latest, version) > 0 || versions[latest] !== minAppVersion) {
  errors.push("versions.json does not match the current Obsidian compatibility.");
}

for (const file of ["main.js", "manifest.json", "styles.css"]) {
  try {
    const built = read(`dist/hover-sidebars/${file}`);
    if (!built.trim()) errors.push(`The built ${file} is empty.`);
    if (file !== "main.js" && built !== read(file)) errors.push(`The built ${file} differs from the source.`);
  } catch {
    errors.push(`The built ${file} is missing or unreadable.`);
  }
}

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(`Beta ${version} metadata and installable files are synchronized.`);
}
