import { canonical, hash } from "../../lib/read-contract.mjs";

export function sourceSnapshot(key, { title, markdown, url = "", author = "", version = 1 }) {
  const payload = { sourceId: "src_" + hash(key).slice(0, 32), title, markdown, url, author };
  return {
    ...payload,
    id: "src_" + hash(canonical(payload)).slice(0, 32),
    hash: hash(markdown),
    version,
    createdAt: "2026-11-01T00:00:00.000Z",
  };
}
