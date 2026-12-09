import fs from "node:fs";

const runNumber = Number(process.env.GITHUB_RUN_NUMBER);
if (!Number.isSafeInteger(runNumber) || runNumber < 1) {
  throw new Error("GITHUB_RUN_NUMBER must be a positive integer.");
}

const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const packageLock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
const [major, minor, currentPatch = "0"] = packageJson.version.split("-")[0].split(".");
const patch = Number(currentPatch) + runNumber;
const version = `${major}.${minor}.${patch}`;

packageJson.version = version;
packageLock.version = version;
packageLock.packages[""].version = version;

fs.writeFileSync("package.json", `${JSON.stringify(packageJson, null, 2)}\n`);
fs.writeFileSync("package-lock.json", `${JSON.stringify(packageLock, null, 2)}\n`);
console.log(`Building release ${version}`);
