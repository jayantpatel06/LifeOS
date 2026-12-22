import {
  classifyClipboardText,
  isImageUrl,
  parseInstagramUrl,
  parseYouTubeUrl,
  sanitizeLinkUrl,
} from "./embeds";

describe("parseYouTubeUrl", () => {
  test("supports standard, short, shorts, live, music, and query-ordered URLs", () => {
    expect(
      parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toEqual({
      id: "dQw4w9WgXcQ",
      start: 0,
      embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    });

    expect(
      parseYouTubeUrl("https://www.youtube.com/watch?si=abc123&v=dQw4w9WgXcQ&t=1m30s"),
    ).toEqual({
      id: "dQw4w9WgXcQ",
      start: 90,
      embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ?start=90",
    });

    expect(
      parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ?t=45"),
    ).toEqual({
      id: "dQw4w9WgXcQ",
      start: 45,
      embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ?start=45",
    });

    expect(
      parseYouTubeUrl("https://www.youtube.com/shorts/abcDEF123_-"),
    ).toEqual({
      id: "abcDEF123_-",
      start: 0,
      embedUrl: "https://www.youtube.com/embed/abcDEF123_-",
    });

    expect(
      parseYouTubeUrl("https://youtube.com/live/liveID_99?feature=share"),
    ).toEqual({
      id: "liveID_99",
      start: 0,
      embedUrl: "https://www.youtube.com/embed/liveID_99",
    });

    expect(
      parseYouTubeUrl("https://music.youtube.com/watch?v=mus1cID_1"),
    ).toEqual({
      id: "mus1cID_1",
      start: 0,
      embedUrl: "https://www.youtube.com/embed/mus1cID_1",
    });
  });

  test("rejects spoofed hosts and unsafe protocols", () => {
    expect(parseYouTubeUrl("https://evil-youtube.com/watch?v=abc123")).toBeNull();
    expect(parseYouTubeUrl("javascript:alert(1)")).toBeNull();
    expect(parseYouTubeUrl("check https://youtu.be/dQw4w9WgXcQ")).toBeNull();
  });
});

describe("parseInstagramUrl", () => {
  test("parses posts, reels, and profile-prefixed reels", () => {
    expect(
      parseInstagramUrl("https://www.instagram.com/p/Cx123Abc/?utm_source=ig_web"),
    ).toEqual({
      id: "Cx123Abc",
      isReel: false,
      embedUrl: "https://www.instagram.com/p/Cx123Abc/embed/",
    });

    expect(
      parseInstagramUrl("https://instagram.com/someuser/reel/Dy456Z_/"),
    ).toEqual({
      id: "Dy456Z_",
      isReel: true,
      embedUrl: "https://www.instagram.com/reel/Dy456Z_/embed/",
    });
  });

  test("rejects non-instagram hosts", () => {
    expect(parseInstagramUrl("https://fakeinstagram.com/p/Cx123Abc/")).toBeNull();
  });
});

describe("image, link sanitization, and clipboard classification", () => {
  test("detects image URLs and rejects non-image paths", () => {
    expect(isImageUrl("https://cdn.example.com/photo.webp?w=800")).toBe(true);
    expect(isImageUrl("https://example.com/article")).toBe(false);
  });

  test("sanitizes link URLs and blocks javascript/data schemes", () => {
    expect(sanitizeLinkUrl("example.com/docs")).toBe("https://example.com/docs");
    expect(sanitizeLinkUrl("mailto:hi@example.com")).toBe("mailto:hi@example.com");
    expect(sanitizeLinkUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeLinkUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
  });

  test("classifies single-URL pastes without hijacking multi-word paragraphs", () => {
    expect(classifyClipboardText("https://youtube.com/shorts/xyz123")?.kind).toBe("youtube");
    expect(classifyClipboardText("https://www.instagram.com/reel/abc123/")?.kind).toBe("instagram");
    expect(classifyClipboardText("https://example.com/pic.png")?.kind).toBe("image");
    expect(
      classifyClipboardText("Watch this clip https://youtube.com/shorts/xyz123"),
    ).toBeNull();
  });
});
