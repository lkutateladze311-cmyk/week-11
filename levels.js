window.LUMALineLevels = [
  {
    name: "Neon Harbor",
    subtitle: "The quiet district",
    bpm: 96,
    speed: 270,
    beats: 40,
    palette: {
      skyTop: "#11172a",
      skyMid: "#182843",
      skyBottom: "#24324b",
      skyline: ["#202e45", "#1a293e", "#142238"],
      ground: "#111a2b",
      accent: "#86f5df",
      hazard: "#f28383",
      hazardEdge: "#ffb5a1",
      block: "#e9ab70",
      blockEdge: "#ffd19a",
      star: "#c4e5f5"
    },
    obstacles: [
      { x: 660, type: "spike" },
      { x: 1000, type: "spike", width: 96 },
      { x: 1430, type: "block" },
      { x: 1810, type: "spike", width: 96 },
      { x: 2230, type: "block" },
      { x: 2650, type: "spike" },
      { x: 2970, type: "spike", width: 96 },
      { x: 3420, type: "block" },
      { x: 3860, type: "spike", width: 96 },
      { x: 4280, type: "block" },
      { x: 4690, type: "spike" },
      { x: 5020, type: "spike", width: 96 },
      { x: 5480, type: "block" },
      { x: 5870, type: "spike", width: 96 },
      { x: 6350, type: "spike" }
    ],
    echoes: [
      { x: 840, y: 300 },
      { x: 1680, y: 286 },
      { x: 2490, y: 300 },
      { x: 3240, y: 288 },
      { x: 4080, y: 300 },
      { x: 5260, y: 286 },
      { x: 6140, y: 300 }
    ]
  },
  {
    name: "Glass Garden",
    subtitle: "The overgrown signal",
    bpm: 112,
    speed: 300,
    beats: 40,
    palette: {
      skyTop: "#17172d",
      skyMid: "#263451",
      skyBottom: "#39515b",
      skyline: ["#29384e", "#233249", "#1b2c42"],
      ground: "#151d30",
      accent: "#b5f6d2",
      hazard: "#f29b88",
      hazardEdge: "#ffd2a5",
      block: "#a99be7",
      blockEdge: "#d1c5ff",
      star: "#d7e8f4"
    },
    obstacles: [
      { x: 560, type: "shard" },
      { x: 900, type: "gate" },
      { x: 1280, type: "shard", width: 96 },
      { x: 1710, type: "block" },
      { x: 2100, type: "shard" },
      { x: 2440, type: "gate" },
      { x: 2820, type: "shard", width: 96 },
      { x: 3270, type: "block" },
      { x: 3670, type: "shard", width: 96 },
      { x: 4110, type: "gate" },
      { x: 4510, type: "shard" },
      { x: 4840, type: "block" },
      { x: 5230, type: "shard", width: 96 },
      { x: 5660, type: "gate" },
      { x: 6080, type: "shard", width: 96 }
    ],
    echoes: [
      { x: 760, y: 292 },
      { x: 1520, y: 280 },
      { x: 2310, y: 300 },
      { x: 3100, y: 282 },
      { x: 3940, y: 295 },
      { x: 4760, y: 282 },
      { x: 5900, y: 296 }
    ]
  },
  {
    name: "High Voltage",
    subtitle: "The grid wakes up",
    bpm: 128,
    speed: 330,
    beats: 48,
    palette: {
      skyTop: "#1d142c",
      skyMid: "#322442",
      skyBottom: "#3d354e",
      skyline: ["#382d4b", "#302741", "#25213a"],
      ground: "#171729",
      accent: "#80eaff",
      hazard: "#ff70b6",
      hazardEdge: "#ffc5e4",
      block: "#f0bf68",
      blockEdge: "#fff0a5",
      star: "#e6d9f7"
    },
    obstacles: [
      { x: 550, type: "spike" },
      { x: 880, type: "gate" },
      { x: 1230, type: "spike", width: 96 },
      { x: 1660, type: "block" },
      { x: 2020, type: "shard" },
      { x: 2360, type: "drone" },
      { x: 2740, type: "spike", width: 96 },
      { x: 3150, type: "gate" },
      { x: 3510, type: "spike" },
      { x: 3860, type: "drone" },
      { x: 4230, type: "shard", width: 96 },
      { x: 4660, type: "block" },
      { x: 5010, type: "spike", width: 96 },
      { x: 5430, type: "gate" },
      { x: 5800, type: "drone" },
      { x: 6180, type: "spike", width: 96 },
      { x: 6610, type: "block" },
      { x: 6980, type: "shard", width: 96 }
    ],
    echoes: [
      { x: 750, y: 286 },
      { x: 1510, y: 295 },
      { x: 2250, y: 280 },
      { x: 3000, y: 292 },
      { x: 3760, y: 282 },
      { x: 4570, y: 297 },
      { x: 5350, y: 284 },
      { x: 6500, y: 290 }
    ]
  }
];

window.LUMALineGetLevelLength = function getLevelLength(level) {
  return Math.round(level.beats * (60 / level.bpm) * level.speed);
};
