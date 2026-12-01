import { canonical, fail, hash } from "./read-contract.mjs";

export const sourceSnapshotCharLimit = 200000;
export const sourceSnapshotByteLimit = 1024 * 1024;
const suffix = "(?:[a-f0-9]{16,64}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})";
export const recordIds = Object.fromEntries(["src", "prop", "evt"].map(prefix => [prefix, new RegExp(`^${prefix}_${suffix}$`)]));
const object = value => value && typeof value === "object" && !Array.isArray(value);
const digest = value => hash(canonical(value));
export function sourceSnapshotId({sourceId, title, markdown, url, author}) {
  return "src_" + digest({sourceId, title, markdown, url, author}).slice(0, 32);
}

function text(value, max, label, { optional = false } = {}) {
  if (optional && value === undefined) return "";
  if (typeof value !== "string" || [...value].length > max || value.includes("\0") || (!optional && !value.trim()))
    fail("invalid_input", `${label}为空、过长或包含无效字符。`);
  return value.trim();
}
function metadataURL(value) {
  const result = text(value, 2000, "来源地址", { optional: true });
  if (!result) return "";
  try {
    const url = new URL(result);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error();
    return url.href;
  } catch { fail("invalid_input", "来源地址需要是不含凭据的HTTP或HTTPS链接。"); }
}

export function validateSourceSnapshot(source) {
  if (!object(source) || !recordIds.src.test(source.id ?? "") || !recordIds.src.test(source.sourceId ?? "") ||
      !Number.isSafeInteger(source.version) || source.version < 1 ||
      typeof source.markdown !== "string" || !source.markdown.trim() || source.markdown.includes("\0") ||
      [...source.markdown].length > sourceSnapshotCharLimit || Buffer.byteLength(source.markdown) > sourceSnapshotByteLimit ||
      source.hash !== hash(source.markdown) || source.id !== sourceSnapshotId(source) ||
      typeof source.createdAt !== "string" || !Number.isFinite(Date.parse(source.createdAt)))
    fail("invalid_input", "原始资料的标识、版本或内容校验失败。");
  text(source.title, 1000, "资料标题");
  text(source.author, 500, "作者", {optional: true});
  metadataURL(source.url);
}
