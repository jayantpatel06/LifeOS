import { mergeAttributes } from "@tiptap/core";
import Youtube from "@tiptap/extension-youtube";
import { parseYouTubeUrl } from "./embeds";

function resolveEmbedSrc(rawSrc, startAttr) {
  const parsed = parseYouTubeUrl(rawSrc);
  if (!parsed) return null;
  if (parsed.id && !parsed.start && startAttr > 0) {
    const url = new URL(parsed.embedUrl);
    url.searchParams.set("start", String(Math.floor(startAttr)));
    return url.toString();
  }
  return parsed.embedUrl;
}

const YoutubeEmbed = Youtube.extend({
  addCommands() {
    return {
      setYoutubeVideo:
        (options) =>
        ({ commands }) => {
          const parsed = parseYouTubeUrl(options.src);
          if (!parsed) return false;
          return commands.insertContent({
            type: this.name,
            attrs: {
              ...options,
              src: parsed.embedUrl,
              start: options.start ?? parsed.start ?? 0,
            },
          });
        },
    };
  },

  addPasteRules() {
    return [];
  },

  renderHTML({ HTMLAttributes }) {
    const { start, ...attrs } = HTMLAttributes;
    const embedSrc = resolveEmbedSrc(attrs.src, start);

    return [
      "div",
      { "data-youtube-video": "" },
      [
        "iframe",
        mergeAttributes(
          this.options.HTMLAttributes,
          {
            width: this.options.width,
            height: this.options.height,
            allowfullscreen: this.options.allowFullscreen ? "true" : undefined,
            loading: "lazy",
            title: "YouTube video player",
            referrerpolicy: "strict-origin-when-cross-origin",
            allow:
              "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
          },
          attrs,
          embedSrc ? { src: embedSrc } : {},
        ),
      ],
    ];
  },
});

export default YoutubeEmbed;
