// src/data/games.ts

export type GameStatus = "unannounced" | "announced" | "coming-soon" | "released";

export interface GamePlatform {
  url: string;
  appId?: string;
}

export interface FeatureHighlight {
  icon: string;
  title: string;
  description: string;
}

export interface PressQuote {
  source: string;
  quote: string;
  url?: string;
}

export interface Award {
  name: string;
  event: string;
  year?: number;
}

export interface SocialProof {
  pressQuotes?: PressQuote[];
  awards?: Award[];
}

export interface Game {
  id: string;
  title: string;
  status: GameStatus;
  releaseDate: string | null;
  price: string | null;
  genre: string;
  tagline: string;
  shortDescription: string;
  longDescription: string;
  features: string[];
  platforms: Record<string, GamePlatform>;
  muxPlaybackId: string | null;
  trailerDuration?: string;
  /** Date the trailer went public, e.g. '2026-02-27' */
  trailerUploadDate?: string;
  steamAssets: {
    header?: string;
    screenshots?: string[];
    screenshotAlts?: string[];
  };
  pressKit: string | null;
  tags: string[];
  /** Language codes the game is playable in, for search data */
  languages?: string[];
  featureHighlights: FeatureHighlight[];
  keyMechanics: {
    core?: string;
    progression?: string;
  };
  requirements?: {
    os: string;
    processor: string;
    memory: string;
    graphics: string;
  };
  audience: {
    primary?: string;
    positioning?: string;
  };
  socialProof?: SocialProof;
  faq?: { question: string; answer: string }[];
  sale?: {
    percent: number;
    salePrice: string;
    platform: string;
    endDate?: string;
  };
}

// Pricing constants — update salePrice here when running a sale so FAQ copy stays in sync.
const PP_BASE_PRICE = "$9.99 USD";
const PP_SALE: Game["sale"] = undefined;
export const PP_STEAM_PRICE = PP_SALE ? PP_SALE.salePrice : PP_BASE_PRICE;

// Trailer hosted on Mux: playback ID, length and the date it went public.
const PP_TRAILER = { playbackId: "DjsuFf7rg5TceJ1H7F9EP4ev3l3DeSh7RJqVeD5bmyE", duration: "PT33S", uploadDate: "2026-11-28" };

export const games: Game[] = [
  {
    id: "pathways-poltergeists",
    title: "Pathways & Poltergeists",
    status: "released",
    releaseDate: "February 27, 2026",
    price: PP_BASE_PRICE,
    genre: "Spatial Puzzle",
    tagline: "Build pathways from puzzle blocks.",
    shortDescription: "Guide ghost friends home by building pathways from polyomino pieces. A cozy-looking spatial puzzle game that will absolutely break your brain.",
    longDescription: "Four little ghosts are lost in the fog. Build them a way home. Each level gives you a board and a handful of stone blocks. Turn them, place them and join every start to its exit. When the path is whole, the ghosts set off on their own.\n\nThe 83 hand-made levels are grouped into seven zones, and each zone brings a new idea: portals that fold the board, one-way paths, switches that open gates, coloured blocks that only fit their own cells, and levels where several ghosts all need their own way through. There are no time limits, and undo works on everything, even a full reset. The Ink Update (November 2026) redrew every screen in a hand-inked style for keyboard, mouse and controller.",
    features: [
      "83 hand-made levels across 7 zones",
      "Portals that fold the board, switches and gates, one-way paths, coloured blocks and several ghosts who all need a way through",
      "No time limits, and every solution is yours to find",
      "Undo any move, and switch between the 3D view and a clean top view",
      "Made for keyboard, mouse or controller, with on-screen prompts that match whatever you're holding",
      "A Steam leaderboard for every level, 8 Steam Achievements and Steam Cloud saves",
      "Accessibility options: HUD size, high contrast, blue and orange placement colours, steady text",
      "HDR on Mac and Windows",
      "Play in 16 languages",
      "On Steam for Windows and macOS (native on Apple Silicon)",
    ],
    platforms: {
      steam: {
        url: "https://store.steampowered.com/app/4085150/Pathways__Poltergeists/",
        appId: "4085150",
      },
    },
    muxPlaybackId: PP_TRAILER.playbackId,
    trailerDuration: PP_TRAILER.duration,
    trailerUploadDate: PP_TRAILER.uploadDate,
    steamAssets: {
      header: "/pp-assets/HeaderCapsule-card.webp",
      // The /pp landing page shows the first three.
      screenshots: [
        "/pp-assets/ink-build.webp",
        "/pp-assets/ink-ghosts-walk.webp",
        "/pp-assets/ink-map.webp",
        "/pp-assets/ink-top-view.webp",
        "/pp-assets/ink-portal.webp",
      ],
      screenshotAlts: [
        "Level 79, Coordination: a purple T-shaped block held over a board of coloured cells, with a tag that lists the keys to move, rotate and place it and says it fits",
        "A white ghost and a green cat ghost cross a finished stone path as the markers along it light up",
        "The hand-drawn level map: a green cat ghost, a red ghost with a halo, and dotted trails lined with gold stars, with level 41, Fast Break, ready to play",
        "Level 34 seen from above and played with a controller: an L-shaped block lights up green where it fits, with button prompts above and below the board",
        "A white ghost bursts out of a blue portal in a flash of orange, on a board with red, green and purple portals",
      ],
    },
    pressKit: "https://drive.google.com/drive/folders/1xcCn678Z3cP55w8ZprwVwsJbbOwFWfJq",
    tags: ["Puzzle", "Logic", "Strategy", "Difficult", "Building", "Grid-Based Movement", "Isometric", "Stylized", "Supernatural", "Singleplayer", "Atmospheric"],
    languages: ["en", "fr", "de", "es-ES", "es-419", "pt-BR", "ja", "ko", "zh-Hans", "zh-Hant", "ru", "uk", "no", "sv", "ro", "th"],
    featureHighlights: [
      {
        icon: "building",
        title: "Build",
        description: "Turn each stone block, place it and join every start to its exit",
      },
      {
        icon: "brain",
        title: "Solve",
        description: "83 hand-made levels across 7 zones, with no time limits",
      },
      {
        icon: "ghost",
        title: "Guide",
        description: "See the ghosts home through portals, gates and one-way paths",
      },
    ],
    keyMechanics: {
      core: "You don't control the ghosts directly. Turn the stone blocks and place them on the board to join each start to its exit. When a path is whole, the ghosts walk it on their own.",
      progression: "Seven zones, each with a new idea: Blockers, Markers, Portals, Doubles (several ghosts at once), Arrows (one-way paths), Locks (switches and gates) and Spectrum (coloured blocks).",
    },
    requirements: {
      os: "Windows 10 version 21H1 (64-bit) or later / macOS 11 Big Sur or later",
      processor: "64-bit processor on Windows / Apple Silicon or Intel on Mac",
      memory: "4 GB RAM",
      graphics: "DirectX 11 compatible GPU on Windows",
    },
    audience: {
      primary: "Women aged 25–32 (from professional playtesting)",
      positioning: "Cozy discovery, honest difficulty. Players drawn in by the aesthetic find themselves deeply engaged by the puzzle design.",
    },
    socialProof: {
      pressQuotes: [
        {
          source: "Professional Playtester",
          quote: "No hesitations. I was playing and thinking to myself that I would buy this game.",
        },
        {
          source: "Professional Playtester",
          quote: "Truly a fantastic game!",
        },
        {
          source: "Professional Playtester",
          quote: "The digital art and graphics were stunning!",
        },
        {
          source: "Professional Playtester",
          quote: "Satisfyingly cute!",
        },
        {
          source: "Professional Playtester",
          quote: "Just enough challenge to keep me engaged without being enough to ragequit.",
        }
      ],
      awards: [],
    },
    faq: [
      {
        question: "What is Pathways & Poltergeists?",
        answer: "Pathways & Poltergeists is a spatial puzzle game by Wise Goose Games about building bridges for lost ghosts. Each level gives you a board and a handful of stone blocks. You turn and place them to join every start to its exit, and when the path is whole, the ghosts walk it on their own. The game has 83 hand-made levels across 7 zones, with portals, switches and gates, one-way paths, coloured blocks and several ghosts at once.",
      },
      {
        question: "How many puzzles does Pathways & Poltergeists have?",
        answer: "Pathways & Poltergeists has 83 hand-made puzzles across 7 zones. Each zone brings a new idea: Blockers, Markers, Portals, Doubles (several ghosts at once), Arrows (one-way paths), Locks (switches and gates) and Spectrum (coloured blocks). There are no filler puzzles; every level is designed around a specific spatial concept.",
      },
      {
        question: "What platforms is Pathways & Poltergeists available on?",
        answer: "Pathways & Poltergeists is available on Steam for Windows PC and macOS, and runs natively on Apple Silicon Macs. It was released on February 27, 2026 and supports 16 languages including English, Japanese, Korean, and more.",
      },
      {
        question: "How much does Pathways & Poltergeists cost?",
        answer: `Pathways & Poltergeists is ${PP_STEAM_PRICE} on Steam. It is a one-time purchase: there are no ads, no in-app purchases, no subscriptions, and no additional paid content. The full game is included in the price.`,
      },
      {
        question: "Does Pathways & Poltergeists have ads or in-app purchases?",
        answer: `No. Pathways & Poltergeists has no ads and no in-app purchases. It is a premium one-time purchase at ${PP_BASE_PRICE}. You get the complete game, all 83 puzzles, with no additional costs, no paywalls, and no interruptions.`,
      },
      {
        question: "Does Pathways & Poltergeists work offline?",
        answer: "Yes. Pathways & Poltergeists works completely offline on both Windows and macOS. No internet connection is required to play; Steam leaderboards and Steam Cloud do need one. It is well suited for travel, commutes, or anywhere you don't have reliable connectivity.",
      },
      {
        question: "Is Pathways & Poltergeists multiplayer?",
        answer: "No, Pathways & Poltergeists is a single-player game, made to be solved at your own pace. On Steam it has a leaderboard for every level, 8 achievements and Steam Cloud saves.",
      },
      {
        question: "Does Pathways & Poltergeists have hints or a hint system?",
        answer: "Every solution is yours to find, so the game does not give puzzle hints. It does show control hints, which tell you what each key or button does, and you can hide them at any time. There are no time limits, you can undo any move, and every puzzle is solvable through logic alone.",
      },
      {
        question: "How long does it take to beat Pathways & Poltergeists?",
        answer: "Completion time varies depending on puzzle experience, but most players can expect 12 to 20+ hours to complete all 83 puzzles. The later zones are significantly more demanding and may take considerably longer for players who prefer to work through puzzles without external help.",
      },
      {
        question: "Is Pathways & Poltergeists good for casual players?",
        answer: "Pathways & Poltergeists has a cozy, approachable visual style and is easy to pick up. There are no time limits, no penalties, and no pressure. However, the puzzle design is genuinely challenging and gets harder as you progress. It is a good fit for players who enjoy a calm atmosphere paired with real difficulty, but players looking for a completely relaxing, low-challenge experience may find the later zones frustrating.",
      },
      {
        question: "What is a spatial puzzle game?",
        answer: "A spatial puzzle game is one where the core challenge involves reasoning about space, shape, and physical relationships rather than language, math, or pattern recognition. Players must mentally rotate, fit, and connect objects in two or three dimensions. Pathways & Poltergeists is a spatial puzzle game: players arrange 3D polyomino pieces on a grid to form connected pathways, requiring them to think about how shapes interlock and how routes flow across the board.",
      },
      {
        question: "What is a polyomino?",
        answer: "A polyomino is a flat shape made by connecting unit squares edge-to-edge. Dominoes (2 squares), trominoes (3 squares), tetrominoes (4 squares, as in Tetris), and pentominoes (5 squares) are all polyomino types. In Pathways & Poltergeists, the polyominoes are 3D stone blocks: single blocks, straight blocks, corners, L shapes, T shapes, zigzags, squares and plus shapes. Players turn and place them to build the path the ghosts follow.",
      },
      {
        question: "What languages does Pathways & Poltergeists support?",
        answer: "Pathways & Poltergeists supports 16 languages: English, French, German, Spanish (Spain), Spanish (Latin America), Portuguese (Brazil), Japanese, Korean, Simplified Chinese, Traditional Chinese, Russian, Ukrainian, Norwegian, Swedish, Romanian and Thai.",
      },
      {
        question: "Who made Pathways & Poltergeists?",
        answer: "Pathways & Poltergeists was made by Wise Goose Games, a two-person independent game studio, founded in 2025. The studio focuses on thoughtfully designed puzzle experiences that balance accessible aesthetics with genuine mechanical depth.",
      },
    ],
    sale: PP_SALE,
  },
];

// Helper: get only visible games (exclude unannounced)
export function getVisibleGames(): Game[] {
  return games.filter((g) => g.status !== "unannounced");
}

// Helper: get released games
export function getReleasedGames(): Game[] {
  return games.filter((g) => g.status === "released");
}

// Helper: get a game by slug
export function getGameBySlug(slug: string): Game | undefined {
  return games.find((g) => g.id === slug && g.status !== "unannounced");
}
