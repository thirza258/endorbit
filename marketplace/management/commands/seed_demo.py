"""Seed Endorbit with a demo marketplace.

Usage:
    python manage.py seed_demo                # categories + demo marketplace
    python manage.py seed_demo --catalog-only # categories + demo listings only
    python manage.py seed_demo --fresh        # delete seeded demo data first

Every price, order, payment and delivery created here is simulated.
"""

from __future__ import annotations

import uuid
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import GuestSession, Profile, SellerProfile
from marketplace.models import Category, Product, ProductImage, ProductVariant
from orders.models import (
    Checkout,
    Order,
    OrderItem,
    OrderStatusHistory,
    SimulatedPayment,
)
from reviews.models import Review
from reviews.services import recalculate_product_rating

User = get_user_model()

CATEGORIES = [
    ("Electronics", "electronics", "🔌", "Phones, audio, cameras and everyday gadgets"),
    ("Computers and Accessories", "computers-and-accessories", "💻", "Laptops, monitors, keyboards and peripherals"),
    ("Fashion", "fashion", "👟", "Clothing, shoes, bags and accessories"),
    ("Home and Living", "home-and-living", "🛋️", "Furniture, kitchen, decor and lighting"),
    ("Books", "books", "📚", "Fiction, non-fiction and coffee-table books"),
    ("Sports and Outdoors", "sports-and-outdoors", "🏃", "Training, fitness and outdoor gear"),
    ("Gaming", "gaming", "🎮", "Consoles, controllers and gaming accessories"),
    ("Beauty and Personal Care", "beauty-and-personal-care", "🧴", "Skincare, fragrance and personal care"),
    ("Toys and Hobbies", "toys-and-hobbies", "🧩", "Building sets, puzzles and collectibles"),
    ("Automotive", "automotive", "🚗", "Car care, accessories and tools"),
    ("Other", "other", "📦", "Everything else in the Endorbit community"),
]

IMG = {
    "keyboard": "/demo/products/keyboard.jpg",
    "keyboard2": "/demo/products/keyboard2.jpg",
    "headphones": "/demo/products/headphones.jpg",
    "headphones2": "/demo/products/headphones2.jpg",
    "laptop": "/demo/products/laptop.jpg",
    "laptop2": "/demo/products/laptop2.jpg",
    "monitor": "/demo/products/monitor.jpg",
    "mouse": "/demo/products/mouse.jpg",
    "phone": "/demo/products/phone.jpg",
    "camera": "/demo/products/camera.jpg",
    "watch": "/demo/products/watch.jpg",
    "speaker": "/demo/products/speaker.jpg",
    "lamp": "/demo/products/lamp.jpg",
    "chair": "/demo/products/chair.jpg",
    "coffee": "/demo/products/coffee.jpg",
    "book1": "/demo/products/book1.jpg",
    "book2": "/demo/products/book2.jpg",
    "book3": "/demo/products/book3.jpg",
    "shoes": "/demo/products/shoes.jpg",
    "yoga": "/demo/products/yoga.jpg",
    "controller": "/demo/products/controller.jpg",
    "console": "/demo/products/console.jpg",
    "skincare": "/demo/products/skincare.jpg",
    "perfume": "/demo/products/perfume.jpg",
    "toy": "/demo/products/toy.jpg",
    "backpack": "/demo/products/backpack.jpg",
    "sneakers": "/demo/products/sneakers.jpg",
    "jacket": "/demo/products/jacket.jpg",
    "carmount": "/demo/products/carmount.jpg",
    "tools": "/demo/products/tools.jpg",
    "charger": "/demo/products/charger.jpg",
    "planner": "/demo/products/planner.jpg",
    "handheld": "/demo/products/handheld.jpg",
    "mug": "/demo/products/mug.jpg",
}

PRODUCTS = [
    {
        "name": "Aurora Mechanical Keyboard",
        "seller": "alice",
        "category": "computers-and-accessories",
        "price": Decimal("850000"),
        "original_price": Decimal("1100000"),
        "brand": "Aurora",
        "condition": "new",
        "tags": ["mechanical keyboard", "programming", "hot-swap", "wireless"],
        "images": ["keyboard", "keyboard2"],
        "featured": True,
        "description": (
            "A compact 75% mechanical keyboard built for long programming sessions. "
            "Gasket-mounted plate, hot-swappable switches, tri-mode wireless and a "
            "soft-touch PBT keycap set. Ships with a coiled USB-C cable."
        ),
        "specs": {"Layout": "75% / 82 keys", "Connectivity": "USB-C, Bluetooth, 2.4 GHz", "Switches": "Hot-swappable linear", "Battery": "4000 mAh"},
        "variants": [("color", "Black", 8, "0"), ("color", "White", 6, "50000"), ("color", "Sand", 4, "50000")],
    },
    {
        "name": "Nimbus Noise-Cancelling Headphones",
        "seller": "alice",
        "category": "electronics",
        "price": Decimal("1350000"),
        "original_price": Decimal("1850000"),
        "brand": "Nimbus",
        "condition": "new",
        "tags": ["headphones", "anc", "audio", "travel"],
        "images": ["headphones", "headphones2"],
        "featured": True,
        "description": (
            "Over-ear wireless headphones with adaptive noise cancellation, 40-hour "
            "battery life and a warm, detailed sound signature. Includes a hard travel "
            "case and a simulated two-year marketplace warranty."
        ),
        "specs": {"Driver": "40 mm dynamic", "Battery": "40 hours", "Codecs": "LDAC, AAC, SBC", "Weight": "254 g"},
        "variants": [("color", "Midnight", 9, "0"), ("color", "Sandstone", 5, "0")],
    },
    {
        "name": "Orbit 14 Ultrabook",
        "seller": "bob",
        "category": "computers-and-accessories",
        "price": Decimal("12500000"),
        "original_price": Decimal("14999000"),
        "brand": "Orbit",
        "condition": "like_new",
        "tags": ["laptop", "ultrabook", "portable", "work"],
        "images": ["laptop", "laptop2"],
        "featured": True,
        "description": (
            "A 14-inch aluminium ultrabook with a 2.8K display, quiet keyboard and "
            "all-day battery. This like-new unit has a light patina on the lid and "
            "comes with the original charger. Perfect for writers and developers."
        ),
        "specs": {"Display": "14\" 2.8K 90 Hz", "Memory": "16 GB", "Battery": "72 Wh", "Weight": "1.19 kg"},
        "variants": [("storage", "512 GB", 4, "0"), ("storage", "1 TB", 3, "1500000")],
    },
    {
        "name": "PixelPro 4K Monitor",
        "seller": "bob",
        "category": "computers-and-accessories",
        "price": Decimal("4200000"),
        "original_price": Decimal("5100000"),
        "brand": "PixelPro",
        "condition": "new",
        "tags": ["monitor", "4k", "desk setup", "usb-c"],
        "images": ["monitor"],
        "description": (
            "27-inch 4K IPS monitor with 98% DCI-P3 coverage, a single-cable USB-C "
            "dock and a height-adjustable stand. Ideal for design work and a clean desk."
        ),
        "specs": {"Panel": "27\" IPS 4K", "Ports": "USB-C 90 W, 2× HDMI, DP", "Refresh": "60 Hz", "Colour": "98% DCI-P3"},
        "variants": [],
    },
    {
        "name": "Glide Wireless Mouse",
        "seller": "charlie",
        "category": "computers-and-accessories",
        "price": Decimal("320000"),
        "original_price": Decimal("450000"),
        "brand": "Glide",
        "condition": "new",
        "tags": ["mouse", "wireless", "ergonomic", "office"],
        "images": ["mouse"],
        "description": (
            "A sculpted silent-click mouse with a 4000 DPI sensor, USB-C charging and "
            "three-device switching. The quiet switches make it a good fit for shared "
            "workspaces and late-night study sessions."
        ),
        "specs": {"Sensor": "4000 DPI", "Battery": "70 days", "Buttons": "6", "Connection": "2.4 GHz + Bluetooth"},
        "variants": [],
    },
    {
        "name": "Lumen Smartphone X",
        "seller": "diana",
        "category": "electronics",
        "price": Decimal("6800000"),
        "original_price": Decimal("7500000"),
        "brand": "Lumen",
        "condition": "good",
        "tags": ["smartphone", "camera", "android", "5g"],
        "images": ["phone"],
        "description": (
            "A well-kept compact smartphone with a 6.2-inch OLED screen, clean camera "
            "system and a fresh battery. Minor scuffs on the frame, screen is flawless. "
            "Includes a case and a simulated 6-month seller guarantee."
        ),
        "specs": {"Display": "6.2\" OLED 120 Hz", "Storage": "256 GB", "Camera": "50 MP main", "Battery health": "94%"},
        "variants": [],
    },
    {
        "name": "FrameOne Mirrorless Camera",
        "seller": "alice",
        "category": "electronics",
        "price": Decimal("9800000"),
        "original_price": Decimal("11200000"),
        "brand": "FrameOne",
        "condition": "like_new",
        "tags": ["camera", "mirrorless", "photography", "travel"],
        "images": ["camera"],
        "featured": True,
        "description": (
            "A compact APS-C mirrorless camera with a 26 MP sensor, film-inspired colour "
            "profiles and in-body stabilisation. Shutter count under 4,000. Comes with a "
            "35 mm prime lens, two batteries and a strap."
        ),
        "specs": {"Sensor": "26 MP APS-C", "Stabilisation": "5-axis IBIS", "Video": "4K 60p", "Lens": "35 mm f/1.8"},
        "variants": [],
    },
    {
        "name": "Pulse Smartwatch",
        "seller": "bob",
        "category": "electronics",
        "price": Decimal("2100000"),
        "original_price": Decimal("2650000"),
        "brand": "Pulse",
        "condition": "new",
        "tags": ["smartwatch", "fitness", "health", "gps"],
        "images": ["watch"],
        "description": (
            "A lightweight GPS smartwatch with heart-rate, sleep and recovery tracking, "
            "a bright always-on display and a ten-day battery. Includes two strap sizes."
        ),
        "specs": {"Display": "1.4\" AMOLED", "Battery": "10 days", "Water rating": "5 ATM", "GPS": "Dual-band"},
        "variants": [("color", "Graphite", 7, "0"), ("color", "Silver", 5, "0")],
    },
    {
        "name": "Echo Portable Speaker",
        "seller": "charlie",
        "category": "electronics",
        "price": Decimal("780000"),
        "original_price": Decimal("950000"),
        "brand": "Echo",
        "condition": "new",
        "tags": ["speaker", "bluetooth", "portable", "waterproof"],
        "images": ["speaker"],
        "description": (
            "A palm-sized waterproof speaker with surprising low end, 18 hours of "
            "playback and USB-C charging. Pair two units for a wider stereo image."
        ),
        "specs": {"Battery": "18 hours", "Water rating": "IP67", "Output": "12 W", "Pairing": "Stereo pair"},
        "variants": [],
    },
    {
        "name": "Halo Desk Lamp",
        "seller": "diana",
        "category": "home-and-living",
        "price": Decimal("420000"),
        "original_price": Decimal("560000"),
        "brand": "Halo",
        "condition": "new",
        "tags": ["lamp", "desk", "lighting", "minimal"],
        "images": ["lamp"],
        "description": (
            "A dimmable LED desk lamp with a warm-to-cool temperature range, a weighted "
            "metal base and touch controls. The soft halo light is easy on the eyes."
        ),
        "specs": {"Colour temp": "2700–5000 K", "Output": "600 lm", "Power": "USB-C 12 W", "Material": "Powder-coated steel"},
        "variants": [],
    },
    {
        "name": "Oakline Lounge Chair",
        "seller": "diana",
        "category": "home-and-living",
        "price": Decimal("2450000"),
        "original_price": Decimal("3100000"),
        "brand": "Oakline",
        "condition": "good",
        "tags": ["chair", "furniture", "oak", "reading"],
        "images": ["chair"],
        "description": (
            "A solid oak lounge chair with a woven seat and a gently reclined back. "
            "Gently used, with a warm honey finish and one small repair underneath "
            "that is not visible in normal use. Local pickup preferred."
        ),
        "specs": {"Frame": "Solid oak", "Seat": "Woven paper cord", "Dimensions": "72 × 76 × 68 cm", "Finish": "Honey oil"},
        "variants": [],
    },
    {
        "name": "BrewMate Coffee Maker",
        "seller": "alice",
        "category": "home-and-living",
        "price": Decimal("1250000"),
        "original_price": Decimal("1550000"),
        "brand": "BrewMate",
        "condition": "new",
        "tags": ["coffee", "kitchen", "pour over", "appliance"],
        "images": ["coffee"],
        "description": (
            "A compact pour-over coffee maker with a built-in grinder, temperature "
            "control and a 600 ml thermal carafe. Makes a quiet, consistent cup for "
            "one or two people."
        ),
        "specs": {"Capacity": "600 ml", "Grinder": "Conical burr", "Power": "900 W", "Carafe": "Double-wall steel"},
        "variants": [],
    },
    {
        "name": "The Quiet Algorithm",
        "seller": "bob",
        "category": "books",
        "price": Decimal("185000"),
        "original_price": Decimal("230000"),
        "brand": "Northline Press",
        "condition": "new",
        "tags": ["book", "fiction", "technology", "novel"],
        "images": ["book1"],
        "description": (
            "A quiet, funny novel about a programmer who inherits a failing bookshop "
            "and discovers a community hiding in its margins. Hardcover, first edition."
        ),
        "specs": {"Format": "Hardcover", "Pages": "312", "Language": "English", "ISBN": "978-602-0000-01"},
        "variants": [],
    },
    {
        "name": "Atlas of Small Worlds",
        "seller": "diana",
        "category": "books",
        "price": Decimal("240000"),
        "original_price": Decimal("320000"),
        "brand": "Meridian Books",
        "condition": "like_new",
        "tags": ["book", "non-fiction", "design", "maps"],
        "images": ["book2", "book3"],
        "description": (
            "An illustrated collection of tiny, improbable places — from a one-room "
            "island library to a desert observatory. Large format, printed on matte paper."
        ),
        "specs": {"Format": "Hardcover", "Pages": "248", "Language": "English", "Size": "24 × 30 cm"},
        "variants": [],
    },
    {
        "name": "AeroRun Running Shoes",
        "seller": "charlie",
        "category": "sports-and-outdoors",
        "price": Decimal("890000"),
        "original_price": Decimal("1200000"),
        "brand": "AeroRun",
        "condition": "new",
        "tags": ["running shoes", "sports", "training", "road"],
        "images": ["shoes"],
        "featured": True,
        "description": (
            "A light daily trainer with a responsive foam midsole, breathable knit upper "
            "and a grippy road outsole. True to size, with a comfortable wider toe box."
        ),
        "specs": {"Drop": "8 mm", "Weight": "238 g (EU 42)", "Use": "Daily road running", "Upper": "Engineered knit"},
        "variants": [("size", "EU 40", 3, "0"), ("size", "EU 41", 4, "0"), ("size", "EU 42", 4, "0"), ("size", "EU 43", 2, "0")],
    },
    {
        "name": "Terra Yoga Mat",
        "seller": "alice",
        "category": "sports-and-outdoors",
        "price": Decimal("275000"),
        "original_price": Decimal("340000"),
        "brand": "Terra",
        "condition": "new",
        "tags": ["yoga", "fitness", "mat", "home workout"],
        "images": ["yoga"],
        "description": (
            "A 5 mm natural-rubber yoga mat with a grippy top layer and useful alignment "
            "marks. Comes with a cotton carry strap and a light natural rubber scent."
        ),
        "specs": {"Thickness": "5 mm", "Size": "183 × 68 cm", "Material": "Natural rubber", "Weight": "2.4 kg"},
        "variants": [],
    },
    {
        "name": "Vector Pro Controller",
        "seller": "bob",
        "category": "gaming",
        "price": Decimal("950000"),
        "original_price": Decimal("1150000"),
        "brand": "Vector",
        "condition": "new",
        "tags": ["controller", "gaming", "wireless", "pc"],
        "images": ["controller"],
        "description": (
            "A pro-style wireless controller with hall-effect sticks, back paddles and "
            "profile switching. Compatible with PC and popular consoles via a dongle."
        ),
        "specs": {"Connection": "2.4 GHz / USB-C", "Sticks": "Hall effect", "Battery": "1200 mAh", "Extras": "Back paddles, carry case"},
        "variants": [],
    },
    {
        "name": "Nebula Mini Console",
        "seller": "charlie",
        "category": "gaming",
        "price": Decimal("3200000"),
        "original_price": Decimal("3800000"),
        "brand": "Nebula",
        "condition": "like_new",
        "tags": ["console", "gaming", "retro", "mini"],
        "images": ["console"],
        "description": (
            "A compact mini console loaded with a curated library of retro-inspired "
            "indie games. Two controllers included. Used for a few evenings, boxed."
        ),
        "specs": {"Storage": "64 GB", "Controllers": "2 wireless", "Output": "4K HDR", "Library": "42 games"},
        "variants": [],
    },
    {
        "name": "Dewdrop Hydrating Serum",
        "seller": "diana",
        "category": "beauty-and-personal-care",
        "price": Decimal("220000"),
        "original_price": Decimal("295000"),
        "brand": "Dewdrop",
        "condition": "new",
        "tags": ["skincare", "serum", "hydrating", "fragrance free"],
        "images": ["skincare"],
        "description": (
            "A lightweight hyaluronic serum with panthenol and a short, fragrance-free "
            "ingredient list. Sealed and unused, with a 2027 expiry date."
        ),
        "specs": {"Volume": "30 ml", "Skin type": "All", "Key actives": "Hyaluronic acid, panthenol", "Fragrance": "None"},
        "variants": [],
    },
    {
        "name": "Cedar and Sea Eau de Parfum",
        "seller": "alice",
        "category": "beauty-and-personal-care",
        "price": Decimal("680000"),
        "original_price": Decimal("820000"),
        "brand": "Cedar and Sea",
        "condition": "new",
        "tags": ["perfume", "fragrance", "cedar", "unisex"],
        "images": ["perfume"],
        "description": (
            "A clean, unisex fragrance of cedar, sea salt and a trace of fig. 85% full "
            "bottle with the original box. A calm everyday scent that lasts well."
        ),
        "specs": {"Volume": "50 ml", "Family": "Woody aquatic", "Concentration": "Eau de parfum", "Fill level": "85%"},
        "variants": [],
    },
    {
        "name": "BrickWorks Space Station Kit",
        "seller": "charlie",
        "category": "toys-and-hobbies",
        "price": Decimal("1150000"),
        "original_price": Decimal("1450000"),
        "brand": "BrickWorks",
        "condition": "new",
        "tags": ["lego", "building", "space", "collectible"],
        "images": ["toy"],
        "description": (
            "A 1,240-piece modular space station kit with a rotating solar array, "
            "two astronaut figures and a display stand. Brand new, sealed box."
        ),
        "specs": {"Pieces": "1,240", "Minifigures": "2", "Recommended age": "10+", "Box": "Sealed"},
        "variants": [],
    },
    {
        "name": "Cedar Trail Backpack",
        "seller": "bob",
        "category": "fashion",
        "price": Decimal("640000"),
        "original_price": Decimal("850000"),
        "brand": "Cedar Trail",
        "condition": "new",
        "tags": ["backpack", "travel", "outdoor", "bag"],
        "images": ["backpack"],
        "description": (
            "A 24-litre weather-resistant daypack with a padded laptop sleeve, "
            "side bottle pockets and a comfortable ventilated back panel. Great for "
            "commutes and short hikes."
        ),
        "specs": {"Volume": "24 L", "Laptop": "Up to 16\"", "Material": "Recycled ripstop", "Weight": "820 g"},
        "variants": [("color", "Forest", 5, "0"), ("color", "Black", 7, "0")],
    },
    {
        "name": "Studio Canvas Sneakers",
        "seller": "diana",
        "category": "fashion",
        "price": Decimal("520000"),
        "original_price": Decimal("650000"),
        "brand": "Studio",
        "condition": "new",
        "tags": ["sneakers", "shoes", "canvas", "casual"],
        "images": ["sneakers"],
        "description": (
            "A clean low-top canvas sneaker with a cushioned insole and a vulcanised "
            "rubber sole. Unworn, with the original box. A versatile everyday shoe."
        ),
        "specs": {"Upper": "Organic canvas", "Sole": "Vulcanised rubber", "Fit": "True to size", "Box": "Included"},
        "variants": [("size", "EU 39", 2, "0"), ("size", "EU 40", 2, "0"), ("size", "EU 41", 2, "0"), ("size", "EU 42", 2, "0")],
    },
    {
        "name": "Northwind Field Jacket",
        "seller": "alice",
        "category": "fashion",
        "price": Decimal("980000"),
        "original_price": Decimal("1250000"),
        "brand": "Northwind",
        "condition": "like_new",
        "tags": ["jacket", "outerwear", "field", "unisex"],
        "images": ["jacket"],
        "description": (
            "A waxed cotton field jacket with four front pockets, a corduroy collar and "
            "a removable liner. Worn twice, no marks. The fabric will continue to soften "
            "with age."
        ),
        "specs": {"Material": "Waxed cotton", "Liner": "Removable quilted", "Pockets": "4 + 1 interior", "Care": "Cold wash"},
        "variants": [("size", "M", 3, "0"), ("size", "L", 4, "0"), ("size", "XL", 2, "0")],
    },
    {
        "name": "DriveLine Car Phone Mount",
        "seller": "charlie",
        "category": "automotive",
        "price": Decimal("165000"),
        "original_price": Decimal("220000"),
        "brand": "DriveLine",
        "condition": "new",
        "tags": ["car", "phone mount", "accessory", "magnetic"],
        "images": ["carmount"],
        "description": (
            "A magnetic vent-mount phone holder with a strong N52 magnet array and a "
            "rubberised grip. Includes a metal plate for MagSafe-style cases."
        ),
        "specs": {"Mount": "Vent clip", "Magnets": "N52 array", "Rotation": "360°", "Compatibility": "Most phones"},
        "variants": [],
    },
    {
        "name": "RoadKit Emergency Tool Set",
        "seller": "bob",
        "category": "automotive",
        "price": Decimal("430000"),
        "original_price": Decimal("540000"),
        "brand": "RoadKit",
        "condition": "new",
        "tags": ["car", "tools", "emergency", "safety"],
        "images": ["tools"],
        "description": (
            "A compact roadside kit with a tyre inflator, jumper-cable adapter, "
            "flashlight, gloves and a first-aid pouch in a moulded case. Never used."
        ),
        "specs": {"Inflator": "12 V digital", "Case": "Moulded hard shell", "Includes": "6 pieces", "Weight": "3.1 kg"},
        "variants": [],
    },
    {
        "name": "Orbit Wireless Charger",
        "seller": "diana",
        "category": "electronics",
        "price": Decimal("310000"),
        "original_price": Decimal("390000"),
        "brand": "Orbit",
        "condition": "new",
        "tags": ["charger", "wireless", "desk", "usb-c"],
        "images": ["charger"],
        "description": (
            "A 15 W magnetic wireless charging puck with a braided USB-C cable and an "
            "aluminium base. Works with most modern phones and earbud cases."
        ),
        "specs": {"Output": "15 W", "Cable": "1.5 m braided", "Material": "Aluminium", "Input": "USB-C PD"},
        "variants": [],
    },
    {
        "name": "Papyrus Weekly Planner",
        "seller": "guest_market",
        "category": "other",
        "price": Decimal("95000"),
        "original_price": Decimal("130000"),
        "brand": "Papyrus",
        "condition": "new",
        "tags": ["planner", "stationery", "desk", "weekly"],
        "images": ["planner"],
        "description": (
            "An undated weekly planner with thick cream paper, a lay-flat binding and "
            "a two-page spread for each week. Made by a guest seller from the Endorbit "
            "community."
        ),
        "specs": {"Format": "A5", "Pages": "192", "Paper": "120 gsm", "Binding": "Lay-flat"},
        "variants": [],
    },
    {
        "name": "Arcade Retro Handheld",
        "seller": "guest_market",
        "category": "gaming",
        "price": Decimal("750000"),
        "original_price": Decimal("940000"),
        "brand": "Arcade",
        "condition": "good",
        "tags": ["handheld", "retro", "gaming", "portable"],
        "images": ["handheld"],
        "description": (
            "A compact retro handheld with a bright 3.5-inch screen, clicky buttons and "
            "a curated set of classic-style games. Light wear on the shell, screen is "
            "scratch-free. Charger included."
        ),
        "specs": {"Screen": "3.5\" IPS", "Battery": "6 hours", "Storage": "32 GB", "Ports": "USB-C, 3.5 mm"},
        "variants": [],
    },
    {
        "name": "Cobalt Enamel Mug",
        "seller": "guest_market",
        "category": "home-and-living",
        "price": Decimal("145000"),
        "original_price": Decimal("190000"),
        "brand": "Cobalt",
        "condition": "new",
        "tags": ["mug", "enamel", "kitchen", "camping"],
        "images": ["mug"],
        "description": (
            "A 350 ml speckled enamel mug with a cobalt rim. Lightweight, durable and "
            "equally at home on a desk or beside a campfire. Hand-wash recommended."
        ),
        "specs": {"Volume": "350 ml", "Material": "Enamelled steel", "Dishwasher": "No", "Weight": "180 g"},
        "variants": [("color", "Cream", 6, "0"), ("color", "Blue rim", 4, "0")],
    },
]


DEMO_USERS = [
    ("alice", "alice@example.com", "Alice Rahman"),
    ("bob", "bob@example.com", "Bob Chen"),
    ("charlie", "charlie@example.com", "Charlie Putra"),
    ("diana", "diana@example.com", "Diana Lestari"),
]


class Command(BaseCommand):
    help = "Seed Endorbit with a demo marketplace (all commerce is simulated)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--catalog-only",
            action="store_true",
            help="Create categories, users and listings but no demo orders/reviews.",
        )
        parser.add_argument(
            "--fresh",
            action="store_true",
            help="Delete seeded demo listings/orders before seeding.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING("Seeding Endorbit demo marketplace…"))
        self.create_categories()
        self.create_users()
        if options["fresh"]:
            self.clear_demo_data()
        self.create_guest_seller()
        self.create_products()
        if not options["catalog_only"]:
            self.create_demo_orders()
        self.stdout.write(self.style.SUCCESS("Done. All orders, payments and deliveries are simulated."))
        self.stdout.write("Demo admin: admin / EndorbitAdmin123!  (change this in production)")
        self.stdout.write("Demo users: alice, bob, charlie, diana / Endorbit123!")

    # ------------------------------------------------------------------
    def create_categories(self):
        for order, (name, slug, icon, description) in enumerate(CATEGORIES):
            Category.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "icon": icon,
                    "description": description,
                    "sort_order": order,
                    "is_active": True,
                },
            )

    def create_users(self):
        for username, email, display in DEMO_USERS:
            user, created = User.objects.get_or_create(
                username=username, defaults={"email": email}
            )
            if created:
                user.set_password("Endorbit123!")
                user.save()
            profile, _ = Profile.objects.get_or_create(user=user)
            profile.display_name = display
            profile.bio = (
                f"{display} is a demo Endorbit seller. All orders and payments here "
                "are simulated."
            )
            profile.save()
            SellerProfile.objects.update_or_create(
                user=user, defaults={"display_name": display}
            )

        admin, created = User.objects.get_or_create(
            username="admin", defaults={"email": "admin@example.com"}
        )
        if created:
            admin.set_password("EndorbitAdmin123!")
        admin.is_staff = True
        admin.is_superuser = True
        admin.save()
        Profile.objects.get_or_create(user=admin)

    def create_guest_seller(self):
        guest, _ = GuestSession.objects.get_or_create(
            key=uuid.UUID("00000000-0000-4000-8000-000000000002"),
            defaults={
                "display_name": "Guest Market",
                "expires_at": timezone.now() + timedelta(days=3650),
            },
        )
        SellerProfile.objects.update_or_create(
            guest=guest,
            defaults={
                "display_name": "Guest Market",
                "bio": "A guest seller demonstrating that Endorbit needs no registration barrier.",
            },
        )
        self.guest_seller = SellerProfile.objects.get(guest=guest)

    def clear_demo_data(self):
        Checkout.objects.filter(idempotency_key__startswith="seed-demo-").delete()
        Product.objects.filter(
            name__in=[product["name"] for product in PRODUCTS]
        ).delete()

    def _seller(self, username):
        if username == "guest_market":
            return self.guest_seller
        return SellerProfile.objects.get(user__username=username)

    def create_products(self):
        for index, spec in enumerate(PRODUCTS):
            seller = self._seller(spec["seller"])
            category = Category.objects.get(slug=spec["category"])
            product, created = Product.objects.get_or_create(
                name=spec["name"],
                defaults={
                    "seller": seller,
                    "category": category,
                    "description": spec["description"],
                    "brand": spec["brand"],
                    "condition": spec["condition"],
                    "tags": spec["tags"],
                    "specs": spec["specs"],
                    "price": spec["price"],
                    "original_price": spec["original_price"],
                    "stock": sum(variant[2] for variant in spec["variants"]) or 10,
                    "status": Product.Status.PUBLISHED,
                    "is_featured": spec.get("featured", False),
                    "views_count": 120 + index * 47,
                    "sales_count": 3 + (index * 7) % 40,
                    "favorites_count": 2 + (index * 5) % 26,
                    "published_at": timezone.now() - timedelta(days=index % 45, hours=index),
                },
            )
            if not created:
                continue
            for position, image_key in enumerate(spec["images"]):
                ProductImage.objects.create(
                    product=product,
                    external_url=IMG[image_key],
                    alt=f"{product.name} photo {position + 1}",
                    is_primary=(position == 0),
                    sort_order=position,
                )
            if spec["variants"]:
                for option_type, value, stock, adjustment in spec["variants"]:
                    ProductVariant.objects.create(
                        product=product,
                        option_type=option_type,
                        option_value=value,
                        stock=stock,
                        price_adjustment=Decimal(adjustment),
                    )
                Product.objects.filter(pk=product.pk).update(
                    stock=sum(variant[2] for variant in spec["variants"])
                )

    # ------------------------------------------------------------------
    def create_demo_orders(self):
        alice = User.objects.get(username="alice")
        bob = User.objects.get(username="bob")
        charlie = User.objects.get(username="charlie")
        diana = User.objects.get(username="diana")

        keyboard = Product.objects.get(name="Aurora Mechanical Keyboard")
        headphones = Product.objects.get(name="Nimbus Noise-Cancelling Headphones")
        ultrabook = Product.objects.get(name="Orbit 14 Ultrabook")
        monitor = Product.objects.get(name="PixelPro 4K Monitor")
        camera = Product.objects.get(name="FrameOne Mirrorless Camera")
        smartwatch = Product.objects.get(name="Pulse Smartwatch")
        coffee = Product.objects.get(name="BrewMate Coffee Maker")
        shoes = Product.objects.get(name="AeroRun Running Shoes")
        chair = Product.objects.get(name="Oakline Lounge Chair")
        serum = Product.objects.get(name="Dewdrop Hydrating Serum")

        self._make_checkout(
            "seed-demo-1",
            bob,
            [(keyboard, 1), (headphones, 1)],
            Order.Status.COMPLETED,
            days_ago=26,
            review_specs=[
                (keyboard, 5, "Excellent typing feel", "My daily driver now. The wireless latency is great and the sand keycaps look better in person."),
                (headphones, 4, "Very comfortable for long calls", "Noise cancelling is strong and the case is genuinely useful. Bass is a little soft, but the clarity is excellent."),
            ],
        )
        self._make_checkout(
            "seed-demo-2",
            charlie,
            [(monitor, 1), (camera, 1)],
            Order.Status.COMPLETED,
            days_ago=18,
            review_specs=[
                (monitor, 5, "Perfect single-cable desk setup", "Colours are excellent and the USB-C dock means one cable for everything."),
                (camera, 5, "A lovely little camera", "The colour profiles are beautiful straight out of camera. Shutter count was exactly as described."),
            ],
        )
        self._make_checkout(
            "seed-demo-3",
            diana,
            [(smartwatch, 1), (coffee, 1)],
            Order.Status.COMPLETED,
            days_ago=14,
            review_specs=[
                (smartwatch, 4, "Great battery, good tracking", "Ten days is real. Sleep tracking is a little optimistic but the GPS is solid."),
                (coffee, 5, "Quiet and consistent", "Makes a very clean cup and the grinder is quieter than expected."),
            ],
        )
        self._make_checkout(
            "seed-demo-4",
            alice,
            [(ultrabook, 1)],
            Order.Status.COMPLETED,
            days_ago=9,
            review_specs=[
                (ultrabook, 5, "Light, fast and honest condition", "The patina was described accurately. Battery easily lasts a workday."),
            ],
        )
        self._make_checkout(
            "seed-demo-5",
            diana,
            [(chair, 1), (serum, 2)],
            Order.Status.DELIVERED,
            days_ago=2,
            review_specs=[],
        )
        self._make_checkout(
            "seed-demo-6",
            bob,
            [(shoes, 1)],
            Order.Status.SHIPPED,
            days_ago=1,
            review_specs=[],
        )

        for product in Product.objects.filter(
            name__in=[spec["name"] for spec in PRODUCTS]
        ):
            recalculate_product_rating(product)

    def _make_checkout(self, key, buyer, lines, final_status, days_ago, review_specs):
        if Checkout.objects.filter(idempotency_key=key).exists():
            return
        created_at = timezone.now() - timedelta(days=days_ago)
        groups = {}
        for product, quantity in lines:
            groups.setdefault(product.seller_id, []).append((product, quantity))

        checkout = Checkout.objects.create(
            idempotency_key=key,
            buyer_user=buyer,
            delivery_method=Checkout.DeliveryMethod.STANDARD,
            recipient_name=buyer.profile.display_name,
            delivery_location="Simulated address, Jakarta",
            payment_method=Checkout.PaymentMethod.DEMO,
            payment_status=(
                Checkout.PaymentStatus.REFUNDED
                if final_status in {Order.Status.CANCELLED, Order.Status.REFUNDED}
                else Checkout.PaymentStatus.PAID
            ),
        )
        Checkout.objects.filter(pk=checkout.pk).update(created_at=created_at)

        total_all = Decimal("0")
        total_items = 0
        order_by_product = {}
        for seller_id, seller_lines in groups.items():
            subtotal = sum(
                (product.price * quantity for product, quantity in seller_lines),
                Decimal("0"),
            )
            shipping = Decimal("15000")
            order = Order.objects.create(
                checkout=checkout,
                seller=seller_lines[0][0].seller,
                buyer_user=buyer,
                status=final_status,
                subtotal=subtotal,
                shipping_fee=shipping,
                total=subtotal + shipping,
                delivery_method=Checkout.DeliveryMethod.STANDARD,
                recipient_name=buyer.profile.display_name,
                delivery_location="Simulated address, Jakarta",
                cancellation_deadline=created_at + timedelta(hours=24),
                completed_at=(
                    created_at + timedelta(days=3)
                    if final_status == Order.Status.COMPLETED
                    else None
                ),
            )
            Order.objects.filter(pk=order.pk).update(created_at=created_at)
            OrderStatusHistory.objects.create(
                order=order,
                from_status="",
                to_status=Order.Status.PENDING,
                actor_user=buyer,
                note="Simulated order placed.",
            )
            for transition in self._status_chain(final_status):
                OrderStatusHistory.objects.create(
                    order=order,
                    from_status=transition[0],
                    to_status=transition[1],
                    actor_user=seller_lines[0][0].seller.user,
                    note="Simulated marketplace update.",
                )
            for product, quantity in seller_lines:
                variant = product.variants.first() if product.variants.exists() else None
                unit_price = product.price + (variant.price_adjustment if variant else Decimal("0"))
                item = OrderItem.objects.create(
                    order=order,
                    product=product,
                    variant=variant,
                    product_name=product.name,
                    product_slug=product.slug,
                    image_url=product.cover_image,
                    seller_name=product.seller.display_name,
                    variant_name=variant.label if variant else "",
                    unit_price=unit_price,
                    quantity=quantity,
                    line_total=unit_price * quantity,
                )
                order_by_product[product.pk] = (item, product)
            total_all += subtotal + shipping
            total_items += sum(quantity for _, quantity in seller_lines)

        checkout.subtotal = total_all - Decimal("15000") * len(groups)
        checkout.shipping_total = Decimal("15000") * len(groups)
        checkout.grand_total = total_all
        checkout.item_count = total_items
        checkout.save()
        SimulatedPayment.objects.create(
            checkout=checkout,
            method=Checkout.PaymentMethod.DEMO,
            amount=total_all,
            status="simulated_paid",
        )

        for product, rating, title, body in review_specs:
            item, product_obj = order_by_product[product.pk]
            if not item.reviewed:
                review = Review.objects.create(
                    product=product_obj,
                    order_item=item,
                    buyer_user=buyer,
                    rating=rating,
                    title=title,
                    body=body,
                )
                Review.objects.filter(pk=review.pk).update(
                    created_at=created_at + timedelta(days=4)
                )
                OrderItem.objects.filter(pk=item.pk).update(reviewed=True)

    @staticmethod
    def _status_chain(final_status):
        chain = [Order.Status.PENDING]
        stages = [
            Order.Status.CONFIRMED,
            Order.Status.PROCESSING,
            Order.Status.READY_FOR_SHIPMENT,
            Order.Status.SHIPPED,
            Order.Status.DELIVERED,
            Order.Status.COMPLETED,
        ]
        if final_status in stages:
            for stage in stages[: stages.index(final_status) + 1]:
                chain.append(stage)
        transitions = []
        previous = ""
        for status in chain:
            transitions.append((previous, status))
            previous = status
        return transitions[1:]