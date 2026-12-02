// Ad options shared by the create-ad form and the server.
export const STYLES = [
  "Premium and elegant",
  "Bold and energetic",
  "Warm and friendly",
  "Playful and colorful",
  "Minimal and modern",
];

export const ASPECT_RATIOS = [
  { id: "16:9", label: "Landscape 16:9", hint: "YouTube, websites, TV" },
  { id: "9:16", label: "Vertical 9:16", hint: "TikTok, Reels, Shorts" },
  { id: "1:1", label: "Square 1:1", hint: "Instagram and Facebook feeds" },
];

export const AD_DURATION_SECONDS = 10;

// Photos in these formats can be used as the opening frame of the video.
export const START_FRAME_TYPES = ["image/jpeg", "image/png", "image/webp"];
