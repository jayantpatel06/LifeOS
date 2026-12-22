import { Node, mergeAttributes } from "@tiptap/core";
import { parseInstagramUrl } from "./embeds";

const SAFE_ID = /^[\w-]+$/;

function buildInstagramEmbedUrl(postId, isReel) {
  if (!postId || !SAFE_ID.test(postId)) return null;
  const segment = isReel ? "reel" : "p";
  return `https://www.instagram.com/${segment}/${postId}/embed/`;
}

const Instagram = Node.create({
  name: "instagram",

  group: "inline",

  inline: true,

  atom: true,

  addOptions() {
    return {
      HTMLAttributes: {},
      width: 280,
      height: 400,
    };
  },

  addAttributes() {
    return {
      src: { default: null },
      postId: { default: null },
      isReel: { default: false },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-instagram-embed]",
        getAttrs: (element) => ({
          src: element.getAttribute("data-src"),
          postId: element.getAttribute("data-post-id"),
          isReel: element.getAttribute("data-is-reel") === "true",
        }),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const { src, postId, isReel, ...rest } = HTMLAttributes;
    const embedUrl = buildInstagramEmbedUrl(postId, isReel);

    return [
      "span",
      mergeAttributes(this.options.HTMLAttributes, rest, {
        "data-instagram-embed": "",
        "data-src": src,
        "data-post-id": postId,
        "data-is-reel": isReel,
        class: "instagram-embed",
      }),
      [
        "iframe",
        {
          ...(embedUrl ? { src: embedUrl } : {}),
          width: this.options.width,
          height: this.options.height,
          frameborder: "0",
          scrolling: "no",
          loading: "lazy",
          title: isReel ? "Instagram reel" : "Instagram post",
          referrerpolicy: "strict-origin-when-cross-origin",
          allowtransparency: "true",
          allowfullscreen: "true",
          class: "rounded-xl bg-muted/10",
        },
      ],
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const { postId, isReel } = node.attrs;
      const embedUrl = buildInstagramEmbedUrl(postId, isReel);

      const wrapper = document.createElement("span");
      wrapper.classList.add("instagram-embed");
      wrapper.setAttribute("data-instagram-embed", "");
      wrapper.contentEditable = "false";

      const iframe = document.createElement("iframe");
      if (embedUrl) iframe.src = embedUrl;
      iframe.width = String(this.options.width);
      iframe.height = String(this.options.height);
      iframe.frameBorder = "0";
      iframe.scrolling = "no";
      iframe.loading = "lazy";
      iframe.title = isReel ? "Instagram reel" : "Instagram post";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allowFullscreen = true;
      iframe.classList.add("rounded-xl", "bg-muted/10");

      wrapper.appendChild(iframe);

      return {
        dom: wrapper,
        stopEvent: () => true,
      };
    };
  },

  addCommands() {
    return {
      setInstagramPost:
        (options) =>
        ({ commands }) => {
          const parsed = parseInstagramUrl(options.src);
          if (!parsed) return false;

          return commands.insertContent({
            type: this.name,
            attrs: {
              src: options.src,
              postId: parsed.id,
              isReel: parsed.isReel,
            },
          });
        },
    };
  },
});

export default Instagram;
export { parseInstagramUrl };
