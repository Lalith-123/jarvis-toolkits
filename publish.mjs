import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    env: { ...process.env, GIT_INDEX_FILE: path.resolve(".git/pages-index") },
  }).trim();
}
if (!fs.existsSync("dist/index.html") || !fs.existsSync("dist/.nojekyll"))
  throw Error("Build first");
const ref = "refs/heads/gh-pages";
let prev = git("ls-remote", "origin", ref).split(/\s/)[0];
if (prev) git("fetch", "origin", ref);
git("read-tree", "--empty");
git("add", "-f", "--", "dist");
const tree = git("write-tree", "--prefix=dist/");
const commit = git(
  "commit-tree",
  tree,
  ...(prev ? ["-p", prev] : []),
  "-m",
  "Publish static Jarvis Toolkits build",
);
console.log(git("push", "origin", commit + ":" + ref));
