// Quality tiers. `keep`: one of every N grass tufts / leaves / flowers is kept.
const TIERS = [
  { name: '低', msaa: 1, keep: 4, cloud: 3072, shadow: 1024, maxPix: 0.6e6 },
  { name: '中', msaa: 4, keep: 2, cloud: 4096, shadow: 2048, maxPix: 1.1e6 },
  { name: '高', msaa: 4, keep: 1, cloud: 6144, shadow: 2048, maxPix: 2.1e6 },
];
