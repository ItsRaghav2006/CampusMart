// Offline evaluation. Reads synthetic fixture JSON on stdin, opens no databases.
const { readFileSync } = require("node:fs");
const { estimate, overlap } = require("../services/marketIntelligence");
const { listings } = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
const eligible = listings.filter((d) => d.available);
const priceReference = eligible.filter(
  (d) => (parseInt(d.id, 16) - 1) % 25 < 20,
);
const heldOut = eligible.filter((d) => (parseInt(d.id, 16) - 1) % 25 >= 20);
const errors = [];
for (const d of heldOut) {
  const comps = priceReference.filter(
    (c) =>
      c.category === d.category &&
      c.condition === d.condition &&
      overlap(c.title, d.title) >= 0.2,
  );
  const { range } = estimate(comps);
  if (range) errors.push(Math.abs(d.price - range.median));
}
const cases = [
  [
    "Complete scientific calculator with original slide cover and instruction manual",
    "Complete scientific calculator with original slide cover and instruction manual",
    true,
  ],
  [
    "Folding desk available with adjustable legs and a spare hinge",
    "Folding desk available with adjustable legs and a spare hinge included",
    true,
  ],
  [
    "Desk lamp with adjustable neck and three brightness levels",
    "Adjustable LED light with three settings on flexible neck",
    true,
  ],
  [
    "Heavy single speed cycle with new tyres recently fitted",
    "Compact folding ruler with brass hinges",
    false,
  ],
  [
    "Bound engineering manual with unmarked diagrams and a hard cover",
    "Graph paper pad with a spiral binder and perforated pages",
    false,
  ],
  [
    "Calculator in original box with manual and protective cover",
    "Laptop in original box with manual and protective cover",
    false,
  ],
];
function confusion(pairs) {
  const res = { tp: 0, fp: 0, tn: 0, fn: 0 };
  for (const [pred, truth] of pairs)
    res[pred ? (truth ? "tp" : "fp") : truth ? "fn" : "tn"]++;
  return res;
}
const duplicates = confusion(
  cases.map(([a, b, t]) => [overlap(a, b) >= 0.85, t]),
);
const anomaly = confusion(
  [
    [100, 100, false],
    [270, 100, true],
    [10, 100, true],
    [340, 100, true],
    [20, 100, false],
    [110, 100, false],
  ].map(([ask, median, t]) => [ask > median * 3 || ask < median / 3, t]),
);
console.log(
  JSON.stringify(
    {
      price: {
        reference: priceReference.length,
        heldOut: heldOut.length,
        estimated: errors.length,
        maeInr: errors.reduce((a, b) => a + b, 0) / errors.length,
      },
      duplicates,
      anomaly,
    },
    null,
    2,
  ),
);
