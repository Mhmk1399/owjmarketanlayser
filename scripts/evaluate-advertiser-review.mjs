import { readFile } from "node:fs/promises";
import { evaluateAdvertiserReview } from "../src/audit/advertiserReview.js";

const index = process.argv.indexOf("--input");
if (index < 0 || !process.argv[index + 1]) throw new Error("Usage: node scripts/evaluate-advertiser-review.mjs --input <de-identified-json-file>");
const input = JSON.parse(await readFile(process.argv[index + 1], "utf8"));
console.log(JSON.stringify(evaluateAdvertiserReview(input), null, 2));
