export type Profile = {
  id: string;
  name: string;
  handle: string;
  bio: string;
  avatar: string;
  color: string;
  following?: boolean;
  isExample?: boolean;
};
export type Post = {
  id: string;
  author: Profile;
  type: "photo" | "thought" | "guide";
  title: string;
  body: string;
  image: string;
  category: string;
  location: string;
  circleId: string;
  createdAt: string;
  likes: number;
  comments: number;
  liked: boolean;
  saved: boolean;
  isExample?: boolean;
};
export const circles = [
  {
    id: "city-life",
    name: "City explorers",
    description: "Find your next neighborhood favorite.",
    emoji: "🏙️",
    color: "#DDEBFF",
  },
  {
    id: "food",
    name: "Good food club",
    description: "Small kitchens. Big discoveries.",
    emoji: "🍜",
    color: "#FFE6CB",
  },
  {
    id: "outdoors",
    name: "Outside people",
    description: "Fresh air, slow trails, new perspectives.",
    emoji: "🌿",
    color: "#E1ECCD",
  },
  {
    id: "creative",
    name: "Make something",
    description: "A space for your creative side quests.",
    emoji: "🎨",
    color: "#F0DFFA",
  },
  {
    id: "home",
    name: "Little home things",
    description: "Make your everyday space feel like you.",
    emoji: "🪴",
    color: "#FBE7D7",
  },
  {
    id: "life",
    name: "Figuring it out",
    description: "Honest questions and useful life lessons.",
    emoji: "☕",
    color: "#E8E5FF",
  },
];
export const categories = [
  "Food",
  "Travel",
  "Everyday",
  "Design",
  "Outdoors",
  "Creativity",
  "Wellness",
  "Style",
];
export const exampleProfiles: Profile[] = [
  {
    id: "example-maya",
    name: "Maya Chen",
    handle: "maya.makes",
    bio: "An example profile for exploring Common. Little spaces, good light, everyday rituals.",
    avatar: "",
    color: "#E4A579",
    isExample: true,
  },
  {
    id: "example-noah",
    name: "Noah Brooks",
    handle: "noah.outside",
    bio: "An example profile. A few more miles, a little less screen time.",
    avatar: "",
    color: "#8AA18A",
    isExample: true,
  },
  {
    id: "example-jules",
    name: "Jules Rivera",
    handle: "jules.finds",
    bio: "An example profile. Neighborhood walks and things worth sharing.",
    avatar: "",
    color: "#AB9CC5",
    isExample: true,
  },
  {
    id: "example-sam",
    name: "Sam Park",
    handle: "sam.cooks",
    bio: "An example profile. Cooking something good with what is already in the fridge.",
    avatar: "",
    color: "#D6AA61",
    isExample: true,
  },
];
const photo = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=85`;
const data: Array<
  [number, Post["type"], string, string, string, string, string, string]
> = [
  [
    0,
    "photo",
    "A little corner, a whole new mood",
    "A lamp, a plant, and a chair you actually want to sit in. Start with the corner you use most; you do not have to redo the whole room.\n\nExample inspiration: save this idea and make it your own.",
    photo("photo-1449247709967-d4461a6a6103"),
    "Design",
    "At home",
    "home",
  ],
  [
    1,
    "guide",
    "Your first slow Sunday outside",
    "My low-effort recipe for a good morning: a nearby trail, a packed snack, and no mileage target.\n\n1. Choose a marked route that fits your ability.\n2. Check the current weather and trail conditions.\n3. Bring water and tell someone your plan.\n4. Leave room to stop and look around.\n\nExample guide — adapt it to your local area.",
    photo("photo-1441974231531-c6227db76b6e"),
    "Outdoors",
    "",
    "outdoors",
  ],
  [
    2,
    "photo",
    "The best part of a new city? Getting a little lost.",
    "Try a different street on your usual walk. Look up. Stop at the shop you always pass. The little discoveries are the ones that make a place feel like yours.\n\nExample story to inspire your first post.",
    photo("photo-1519501025264-65ba15a82390"),
    "Travel",
    "New York",
    "city-life",
  ],
  [
    3,
    "guide",
    "A dinner formula you can remember",
    "One grain + one protein + two vegetables + a sauce you love.\n\nCook the grain. Roast or sauté the vegetables. Add beans, tofu, eggs, or whatever protein works for you. Finish with lemon, olive oil, and herbs. Make enough for tomorrow.\n\nExample recipe framework — adjust for allergies and preferences.",
    photo("photo-1547592180-85f173990554"),
    "Food",
    "Your kitchen",
    "food",
  ],
  [
    0,
    "thought",
    "",
    "A small thing that made today better: putting my phone in another room while I made breakfast. What is one tiny habit you would recommend?\n\nExample conversation starter.",
    "",
    "Everyday",
    "",
    "life",
  ],
  [
    2,
    "photo",
    "For the love of a quiet coffee shop",
    "Window seat, something warm, a notebook with no agenda. A good afternoon does not need to be a productive one.\n\nExample inspiration. Share your own favorite local spot.",
    photo("photo-1501339847302-ac426a4a7cbb"),
    "Food",
    "",
    "food",
  ],
  [
    1,
    "photo",
    "A reminder to take the scenic route",
    "The kind of view that makes you put the camera down for a minute.\n\nExample travel inspiration.",
    photo("photo-1464822759023-fed622ff2c3b"),
    "Outdoors",
    "",
    "outdoors",
  ],
  [
    0,
    "guide",
    "Make a rented place feel like home",
    "Three easy starting points:\n\n• Bring your lighting down to eye level.\n• Group the things you love instead of scattering them.\n• Give everyday objects a place to land.\n\nCheck your lease before making physical changes.\n\nExample guide for your saved collection.",
    photo("photo-1616486338812-3dadae4b4ace"),
    "Design",
    "",
    "home",
  ],
  [
    3,
    "thought",
    "",
    "What is the meal you make when you do not want to cook? Mine is rice, a fried egg, and whatever crunchy vegetable is left.\n\nExample conversation starter.",
    "",
    "Food",
    "",
    "food",
  ],
  [
    2,
    "guide",
    "A no-pressure creative afternoon",
    "Pick one ordinary thing near you and sketch it for ten minutes. No special materials. No need to post the result.\n\nIf you want to share, tell us what you noticed while making it.\n\nExample creative prompt.",
    photo("photo-1513364776144-60967b0f800f"),
    "Creativity",
    "",
    "creative",
  ],
  [
    1,
    "thought",
    "",
    "You do not need a big weekend plan. A walk with a friend counts. Reading a few pages counts. Rest counts.\n\nExample reflection.",
    "",
    "Wellness",
    "",
    "life",
  ],
  [
    3,
    "photo",
    "The weekend starts at the market",
    "Choose one seasonal ingredient you do not usually buy, then build a meal around it. Ask the seller how they like to prepare it.\n\nExample food inspiration.",
    photo("photo-1542838132-92c53300491e"),
    "Food",
    "",
    "food",
  ],
];
export const examplePosts: Post[] = data.map((p, i) => ({
  id: `example-post-${i + 1}`,
  author: exampleProfiles[p[0]],
  type: p[1],
  title: p[2],
  body: p[3],
  image: p[4],
  category: p[5],
  location: p[6],
  circleId: p[7],
  createdAt: new Date(Date.UTC(2026, 11, 1, 12 - i)).toISOString(),
  likes: 0,
  comments: 0,
  liked: false,
  saved: false,
  isExample: true,
}));
