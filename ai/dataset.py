"""Synthetic catalogue families and independently phrased intent judgments."""

import json
import random
import sys

# category, listing title, description, typical INR, two judged alternative queries
FAMILIES = [
    (
        "Textbooks",
        "Engineering Mathematics by Grewal",
        "Worked integrals and differential equations",
        480,
        "calculus practice book",
        "help with integration homework",
    ),
    (
        "Textbooks",
        "Campbell Biology",
        "Illustrated introductory life science textbook",
        650,
        "intro biology book",
        "study cell structure",
    ),
    (
        "Engineering equipment",
        "A3 drafting board",
        "Parallel ruler for technical drawing sheets",
        600,
        "technical drawing surface",
        "draw architectural plans",
    ),
    (
        "Engineering equipment",
        "Arduino Uno R3",
        "ATmega328P programmable microcontroller board",
        480,
        "microcontroller starter board",
        "build a robotics prototype",
    ),
    (
        "Calculators",
        "Casio fx-991EX",
        "Scientific calculator with matrix and complex number modes",
        780,
        "non programmable calculator",
        "solve matrices in exams",
    ),
    (
        "Calculators",
        "Texas Instruments BA II Plus",
        "Financial calculator for interest and amortization",
        1450,
        "finance calculator",
        "calculate loan repayments",
    ),
    (
        "Electronics",
        "Sony MDR-ZX110",
        "Wired over-ear stereo headphones",
        690,
        "wired headphones",
        "listen to lectures privately",
    ),
    (
        "Electronics",
        "TP-Link Archer C6",
        "Dual band wireless gigabit router",
        1250,
        "wifi router",
        "share broadband in hostel",
    ),
    (
        "Laptop accessories",
        "Anker USB-C hub",
        "HDMI output and USB ports for notebook computers",
        850,
        "laptop adapter",
        "connect laptop to projector",
    ),
    (
        "Laptop accessories",
        "Adjustable laptop stand",
        "Aluminium riser with folding legs",
        490,
        "notebook riser",
        "raise screen to eye level",
    ),
    (
        "Furniture",
        "Foldable study desk",
        "Compact writing table with folding frame",
        1400,
        "writing table",
        "somewhere to study in my room",
    ),
    (
        "Furniture",
        "Lumbar office chair",
        "Adjustable padded swivel seat",
        1600,
        "desk chair",
        "back support while studying",
    ),
    (
        "Bicycles",
        "Riverside 120 hybrid bicycle",
        "Seven-speed commuter cycle with mudguards",
        5800,
        "campus bike",
        "ride between lecture halls",
    ),
    (
        "Bicycles",
        "BTwin cycle helmet",
        "Adjustable ventilated head protection for cyclists",
        390,
        "bike helmet",
        "protect my head while cycling",
    ),
    (
        "Stationery",
        "Rotring mechanical pencil set",
        "Fine lead pencils with refills for drawing",
        180,
        "drafting pencils",
        "precise lines for sketches",
    ),
    (
        "Stationery",
        "Classmate spiral notebooks",
        "Ruled paper and bound revision pads",
        120,
        "ruled writing pads",
        "take notes during lectures",
    ),
    (
        "Hostel essentials",
        "Philips electric kettle",
        "Stainless steel water boiler with auto cutoff",
        550,
        "water heater jug",
        "boil water for tea",
    ),
    (
        "Hostel essentials",
        "Cotton single bedsheet",
        "Fitted dorm mattress cover with pillowcase",
        260,
        "bedding sheet",
        "cover my hostel mattress",
    ),
    (
        "Sports equipment",
        "Yonex GR 303 badminton racket",
        "Lightweight racquet with carry case",
        450,
        "shuttle racket",
        "play badminton after class",
    ),
    (
        "Sports equipment",
        "Cosco size 5 football",
        "Stitched outdoor soccer ball",
        350,
        "soccer ball",
        "play football on the field",
    ),
]


def dataset(seed=731):
    rng = random.Random(seed)
    docs, queries = [], []
    for family, (category, title, desc, price, synonym, intent) in enumerate(FAMILIES):
        for n in range(25):
            docs.append(
                {
                    "id": f"{family * 25 + n + 1:024x}",
                    "title": title
                    + " · "
                    + rng.choice(["boxed", "standard", "campus sale", "with manual"]),
                    "description": desc
                    + ". "
                    + rng.choice(
                        ["Light wear.", "Original packaging.", "Recently purchased."]
                    ),
                    "category": category,
                    "condition": rng.choice(["new", "used"]),
                    "price": round(price * rng.uniform(0.65, 1.2)),
                    "available": n % 11 != 0,
                    "family": family,
                }
            )
        for q, filters in [
            (title, {}),
            (synonym, {"category": category}),
            (intent, {"max_price": price}),
            (title[0] + title[2:], {}),
        ]:
            queries.append(
                (
                    q,
                    filters,
                    {
                        d["id"]
                        for d in docs
                        if d["family"] == family
                        and d["available"]
                        and d["price"] <= filters.get("max_price", 1e9)
                    },
                )
            )
    queries.extend(
        [
            ("freezer compressor", {}, set()),
            ("passport renewal", {}, set()),
            (
                "board",
                {},
                {d["id"] for d in docs if d["available"] and d["family"] in (2, 3)},
            ),
        ]
    )
    return docs, queries


def interactions(docs):
    rng = random.Random(912)
    eligible = [d for d in docs if d["available"]]
    events = []
    for user in range(100):
        interest = rng.randrange(len(FAMILIES))
        pool = [d for d in eligible if d["family"] == interest]
        for day in range(12):
            if user >= 85 and day < 9:
                continue
            item = rng.choice(pool if rng.random() < 0.8 else eligible)
            events.append(
                (
                    day,
                    user,
                    item["id"],
                    rng.choice(["view", "wish", "offer", "purchase"]),
                )
            )
    return sorted(events)


if __name__ == "__main__":
    docs, _ = dataset()
    json.dump(
        {"synthetic": True, "listings": docs, "events": interactions(docs)}, sys.stdout
    )
