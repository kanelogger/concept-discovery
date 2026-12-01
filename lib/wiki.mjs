import { dirname, resolve } from "node:path";
import { headingQuestion } from "./reading-markdown.mjs";
import { fail } from "./siyuan.mjs";
import { execute } from "./commands.mjs";
import { createWikiStore } from "./wiki-store.mjs";

export { headingQuestion };

export const wikiCommands = new Set([
  "sources-list", "source-get", "wiki-card",
  "wiki-proposals", "wiki-proposal", "wiki-events",
]);

export async function executeWiki(api, command, input = {}, options = {}) {
  if (!wikiCommands.has(command)) fail("invalid_command", "此知识整理操作已下线或未开放。");
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("invalid_input", "需要JSON对象。");
  const { publicUrl = "", signal, executeCommand = execute } = options;
  if (command === "wiki-card") {
    signal?.throwIfAborted();
    const card = await executeCommand(api, "get-document", {id:input.id}, {publicUrl, signal});
    return {id:card.id, revision:card.revision, question:headingQuestion(card.markdown)};
  }
  const libraryId = await api.identity({ signal });
  signal?.throwIfAborted();
  const store = createWikiStore(options.wikiRoot ?? resolve(dirname(api.c.dataDir), "wiki"), libraryId, { readOnly: true });

  if (command === "sources-list") return { items: store.listSources().map(({ markdown, ...source }) => ({ ...source, characters: [...markdown].length })) };
  if (command === "source-get") return store.getSource(input.id);
  if (command === "wiki-events") return { items: store.events() };
  if (command === "wiki-proposals") return { items: store.listProposals().filter(record => record.kind === "proposal") };
  if (command === "wiki-proposal") {
    const record = store.getProposal(input.id);
    if (record.kind !== "proposal") fail("outside_scope", "此归档记录不是整理提案。");
    return record;
  }
}
