import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export const SearchReplacePluginKey = new PluginKey("searchAndReplace");

function findMatches(doc, searchTerm, caseSensitive) {
  if (!searchTerm) return [];
  const needle = caseSensitive ? searchTerm : searchTerm.toLowerCase();
  const matches = [];

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const haystack = caseSensitive ? node.text : node.text.toLowerCase();
    let offset = 0;
    while (offset <= haystack.length - needle.length) {
      const idx = haystack.indexOf(needle, offset);
      if (idx === -1) break;
      matches.push({
        from: pos + idx,
        to: pos + idx + needle.length,
      });
      offset = idx + Math.max(1, needle.length);
    }
  });

  return matches;
}

function buildDecorations(doc, results, currentIndex) {
  if (!results.length) return DecorationSet.empty;
  const decorations = results.map((match, idx) =>
    Decoration.inline(match.from, match.to, {
      class:
        idx === currentIndex
          ? "search-result search-result-current"
          : "search-result",
    }),
  );
  return DecorationSet.create(doc, decorations);
}

export const SearchAndReplace = Extension.create({
  name: "searchAndReplace",

  addOptions() {
    return {
      onOpenFind: null,
    };
  },

  addStorage() {
    return {
      searchTerm: "",
      replaceTerm: "",
      caseSensitive: false,
      results: [],
      currentIndex: 0,
    };
  },

  addCommands() {
    const refresh = (editor, storage) => {
      storage.results = findMatches(
        editor.state.doc,
        storage.searchTerm,
        storage.caseSensitive,
      );
      if (!storage.results.length) {
        storage.currentIndex = 0;
      } else if (storage.currentIndex >= storage.results.length) {
        storage.currentIndex = 0;
      }
      editor.view.dispatch(
        editor.state.tr.setMeta(SearchReplacePluginKey, { updated: true }),
      );
    };

    const scrollToMatch = (editor, match) => {
      if (!match) return;
      try {
        const coords = editor.view.domAtPos(match.from);
        const el =
          coords.node.nodeType === 1
            ? coords.node
            : coords.node.parentElement;
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch {}
    };

    return {
      setSearchTerm:
        (searchTerm) =>
        ({ editor }) => {
          this.storage.searchTerm = searchTerm;
          this.storage.currentIndex = 0;
          refresh(editor, this.storage);
          if (this.storage.results[0]) {
            scrollToMatch(editor, this.storage.results[0]);
          }
          return true;
        },

      setReplaceTerm: (replaceTerm) => () => {
        this.storage.replaceTerm = replaceTerm;
        return true;
      },

      setCaseSensitive:
        (caseSensitive) =>
        ({ editor }) => {
          this.storage.caseSensitive = Boolean(caseSensitive);
          this.storage.currentIndex = 0;
          refresh(editor, this.storage);
          return true;
        },

      nextSearchResult:
        () =>
        ({ editor }) => {
          const { results } = this.storage;
          if (!results.length) return false;
          this.storage.currentIndex =
            (this.storage.currentIndex + 1) % results.length;
          refresh(editor, this.storage);
          scrollToMatch(editor, results[this.storage.currentIndex]);
          return true;
        },

      previousSearchResult:
        () =>
        ({ editor }) => {
          const { results } = this.storage;
          if (!results.length) return false;
          this.storage.currentIndex =
            (this.storage.currentIndex - 1 + results.length) % results.length;
          refresh(editor, this.storage);
          scrollToMatch(editor, results[this.storage.currentIndex]);
          return true;
        },

      replaceCurrent:
        () =>
        ({ editor, state, dispatch }) => {
          const { results, currentIndex, replaceTerm } = this.storage;
          const match = results[currentIndex];
          if (!match) return false;
          if (dispatch) {
            const tr = state.tr.insertText(replaceTerm, match.from, match.to);
            dispatch(tr);
            this.storage.results = findMatches(
              editor.state.doc,
              this.storage.searchTerm,
              this.storage.caseSensitive,
            );
            if (
              this.storage.currentIndex >= this.storage.results.length &&
              this.storage.results.length
            ) {
              this.storage.currentIndex = 0;
            }
          }
          return true;
        },

      replaceAll:
        () =>
        ({ editor, state, dispatch }) => {
          const { results, replaceTerm } = this.storage;
          if (!results.length) return false;
          if (dispatch) {
            const tr = state.tr;
            for (let i = results.length - 1; i >= 0; i--) {
              const { from, to } = results[i];
              tr.insertText(replaceTerm, from, to);
            }
            dispatch(tr);
            this.storage.results = [];
            this.storage.currentIndex = 0;
          }
          return true;
        },

      clearSearch:
        () =>
        ({ editor }) => {
          this.storage.searchTerm = "";
          this.storage.replaceTerm = "";
          this.storage.results = [];
          this.storage.currentIndex = 0;
          refresh(editor, this.storage);
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-f": () => {
        if (typeof this.options.onOpenFind === "function") {
          this.options.onOpenFind();
          return true;
        }
        return false;
      },
    };
  },

  addProseMirrorPlugins() {
    const extension = this;
    return [
      new Plugin({
        key: SearchReplacePluginKey,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, oldSet, oldState, newState) => {
            const storage = extension.storage;
            if (tr.docChanged) {
              storage.results = findMatches(
                newState.doc,
                storage.searchTerm,
                storage.caseSensitive,
              );
              if (storage.currentIndex >= storage.results.length) {
                storage.currentIndex = 0;
              }
            }
            if (
              tr.docChanged ||
              tr.getMeta(SearchReplacePluginKey)?.updated
            ) {
              return buildDecorations(
                newState.doc,
                storage.results,
                storage.currentIndex,
              );
            }
            return oldSet.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
