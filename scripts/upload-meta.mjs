// Upload token image + metadata to Flap's IPFS gateway -> returns metadata CID to use as `meta`.
// Usage: node upload-meta.mjs [--image path] [--description "..."] [--website url] [--twitter url]
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadDeployments, saveDeployments } from "./lib.mjs";

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const imagePath = arg("image", path.join(ROOT, "submission-assets", "logo.png"));
const description = arg("description", "Five sealed lots. One fair price. FHE-sealed allocation launches on Flap Pool Launch (BSC testnet prototype, test USD only).");
const website = arg("website", "https://github.com/rahaman786mys/pentaseal-flap");
const twitter = arg("twitter", "https://x.com/envel_xyz");
const dep = loadDeployments();
const creator = arg("creator", dep.deployer || "0x0000000000000000000000000000000000000000");

const img = fs.readFileSync(imagePath);
const blob = new Blob([img], { type: "image/png" });
const form = new FormData();
form.append("operations", JSON.stringify({
  query: "mutation Create($file: Upload!, $meta: MetadataInput!) { create(file: $file, meta: $meta) }",
  variables: { file: null, meta: { description, website, twitter, telegram: null, creator } },
}));
form.append("map", JSON.stringify({ "0": ["variables.file"] }));
form.append("0", blob, path.basename(imagePath));

const res = await fetch("https://funcs.flap.sh/api/upload", { method: "POST", body: form });
const text = await res.text();
console.log("status", res.status, text);
let cid = null;
try {
  const j = JSON.parse(text);
  cid = j?.data?.create || null;
  if (!cid) throw new Error("no CID in response");
} catch (e) {
  console.error("upload failed", e.message);
  process.exit(1);
}
dep.tokenMeta = { cid, image: path.basename(imagePath), description, website, twitter, creator, uploadedAt: new Date().toISOString() };
saveDeployments(dep);
console.log("metadata CID", cid);
