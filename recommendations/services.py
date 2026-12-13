from __future__ import annotations

import json
import os
import random
import re
from decimal import Decimal

import requests
from django.db.models import Q

from marketplace.models import Category, Product
from marketplace.services import public_products, recommended_for_actor

DEFAULT_OPENROUTER_FREE_MODELS = (
    "openrouter/free",
    "google/gemma-4-31b-it:free",
    "google/gemma-4-26b-a4b-it:free",
    "nvidia/nemotron-3.5-lightning:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "cohere/north-mini-code:free",
    "liquid/lfm-3-1.7b:free",
    "inclusionai/ling-3.2-flash:free",
    "dots-studio/dots-3-note-preview:free",
)

STOPWORDS = {
    "i",
    "need",
    "want",
    "a",
    "an",
    "the",
    "for",
    "with",
    "under",
    "below",
    "less",
    "than",
    "over",
    "above",
    "between",
    "and",
    "best",
    "good",
    "cheap",
    "cheapest",
    "me",
    "my",
    "please",
    "find",
    "show",
    "looking",
    "recommend",
    "something",
    "product",
    "products",
    "rp",
    "idr",
    "budget",
    "around",
    "about",
    "max",
    "maximum",
}

CATEGORY_SYNONYMS = {
    "electronics": ["electronics", "gadget", "gadgets", "device"],
    "computers-and-accessories": [
        "computer",
        "computers",
        "laptop",
        "laptops",
        "keyboard",
        "keyboards",
        "mouse",
        "monitor",
        "pc",
        "accessory",
        "accessories",
    ],
    "fashion": ["fashion", "shirt", "shoes", "jacket", "dress", "clothes", "wear"],
    "home-and-living": ["home", "living", "furniture", "kitchen", "decor", "lamp"],
    "books": ["book", "books", "novel", "reading"],
    "sports-and-outdoors": ["sport", "sports", "outdoor", "outdoors", "fitness", "running"],
    "gaming": ["gaming", "game", "games", "console", "controller"],
    "beauty-and-personal-care": ["beauty", "skincare", "care", "cosmetics", "hair"],
    "toys-and-hobbies": ["toy", "toys", "hobby", "hobbies", "puzzle"],
    "automotive": ["car", "automotive", "vehicle", "motor", "auto"],
}


def _parse_amount(raw: str) -> float | None:
    text = raw.lower().replace("rp", "").replace("idr", "").strip()
    multiplier = 1
    if re.search(r"(jt|juta|million|m)\b", text):
        multiplier = 1_000_000
    elif re.search(r"(rb|ribu|k)\b", text):
        multiplier = 1_000
    text = re.sub(r"(jt|juta|million|m|rb|ribu|k)\b", "", text)
    text = re.sub(r"[^0-9,.]", "", text)
    if not text:
        return None
    # Treat dots and commas as thousands separators when there are 3 digits
    # after them; otherwise as decimals.
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", text):
        text = re.sub(r"[.,]", "", text)
    else:
        text = text.replace(",", ".")
    try:
        return float(Decimal(text)) * multiplier
    except Exception:  # noqa: BLE001
        return None


MONEY = r"((?:rp|idr)?\s*\d[\d.,]*\s*(?:jt|juta|million|m|rb|ribu|k)?)"


def parse_query(query: str) -> dict:
    text = query.lower().strip()
    filters = {"min_price": None, "max_price": None, "category": None}
    between = re.search(
        rf"between\s+{MONEY}\s*(?:and|-|to)\s*{MONEY}", text
    )
    if between:
        filters["min_price"] = _parse_amount(between.group(1))
        filters["max_price"] = _parse_amount(between.group(2))
    else:
        upper = re.search(
            rf"(?:under|below|less than|up to|max(?:imum)?|budget(?: of)?|around|about)\s+{MONEY}",
            text,
        )
        if upper:
            filters["max_price"] = _parse_amount(upper.group(1))
        lower = re.search(rf"(?:over|above|more than|at least|from)\s+{MONEY}", text)
        if lower:
            filters["min_price"] = _parse_amount(lower.group(1))

    categories = list(Category.objects.filter(is_active=True))
    for category in categories:
        words = CATEGORY_SYNONYMS.get(category.slug, [])
        if category.slug in text or category.name.lower() in text:
            filters["category"] = category.slug
            break
        if any(re.search(rf"\b{re.escape(word)}\b", text) for word in words):
            filters["category"] = category.slug
            break

    tokens = [
        token
        for token in re.findall(r"[a-z0-9][a-z0-9+.-]{1,}", text)
        if token not in STOPWORDS
        and not token.isdigit()
        and not re.fullmatch(r"(rp|idr)\d*", token)
    ]
    filters["tokens"] = tokens[:10]
    return filters


def _score(product, filters, category_map):
    tokens = filters["tokens"]
    name = product.name.lower()
    brand = (product.brand or "").lower()
    description = product.description.lower()
    tags = " ".join(str(tag) for tag in (product.tags or [])).lower()
    category_name = category_map.get(product.category_id, "").lower()
    seller = product.seller.display_name.lower()

    score = 0.0
    reasons = []
    matched_terms = []
    for token in tokens:
        if token in name:
            score += 5
            matched_terms.append(token)
        elif token in brand:
            score += 4
            matched_terms.append(token)
        elif token in tags:
            score += 3
            matched_terms.append(token)
        elif token in category_name:
            score += 2
            matched_terms.append(token)
        elif token in description:
            score += 1
            matched_terms.append(token)
        elif token in seller:
            score += 1
    if tokens and not matched_terms:
        # When the visitor named product terms, require at least one real match;
        # a shared category alone is not enough to call something relevant.
        return None
    if matched_terms:
        unique = list(dict.fromkeys(matched_terms))[:4]
        reasons.append("matches “" + "”, “".join(unique) + "”")
    if filters["category"] and product.category.slug == filters["category"]:
        score += 4
        reasons.append(f"from the {product.category.name} category")
    if filters["max_price"] is not None:
        if product.price <= Decimal(str(filters["max_price"])):
            score += 4
            reasons.append(f"within your Rp{product.price:,.0f} budget")
        else:
            return None
    if filters["min_price"] is not None and product.price < Decimal(
        str(filters["min_price"])
    ):
        return None
    score += float(product.rating_average or 0) * 0.8
    if product.review_count:
        reasons.append(f"rated {float(product.rating_average):.1f}★ by {product.review_count} buyer(s)")
    score += min(product.sales_count, 50) * 0.05
    if product.stock <= 0:
        score -= 2
        reasons.append("currently out of stock")
    elif product.stock <= 3:
        reasons.append(f"only {product.stock} left")
    if not reasons:
        reasons.append("a popular listing in the marketplace")
    return {
        "score": round(score, 2),
        "match_reason": "This product " + "; ".join(reasons[:3]) + ".",
    }


def _category_map():
    return dict(Category.objects.values_list("id", "name"))


def recommend(actor, query: str, limit: int = 8):
    query = (query or "").strip()
    if not query:
        products = recommended_for_actor(actor, limit=limit)
        return {
            "query": "",
            "filters": {},
            "products": [
                {
                    "product": product,
                    "match_reason": "Recommended from your cart, wishlist and marketplace activity.",
                    "score": 0,
                }
                for product in products
            ],
            "answer": (
                "Here are a few listings picked from your activity and the wider "
                "marketplace. Tell me a budget or a category to narrow it down."
            ),
            "assistant": "rules",
        }

    filters = parse_query(query)
    category_map = _category_map()
    base = public_products().filter(stock__gt=0)
    if filters["category"]:
        category = Category.objects.filter(slug=filters["category"]).first()
        if category:
            base = base.filter(category_id__in=category.descendant_ids())

    candidates = list(base.order_by("-rating_average", "-sales_count")[:300])
    scored = []
    for product in candidates:
        result = _score(product, filters, category_map)
        if result:
            scored.append({"product": product, **result})
    scored.sort(key=lambda row: row["score"], reverse=True)
    top = scored[:limit]

    filters_payload = {
        "min_price": filters["min_price"],
        "max_price": filters["max_price"],
        "category": filters["category"],
        "tokens": filters["tokens"],
    }
    answer = _rule_answer(query, top, filters)
    assistant = "rules"
    if top and (
        os.getenv("OPENROUTER_API_KEY")
        or os.getenv("DEEPSEEK_API_KEY")
        or os.getenv("OPENAI_API_KEY")
    ):
        llm_answer = _llm_answer(query, top)
        if llm_answer:
            answer = llm_answer
            assistant = "llm"
    return {
        "query": query,
        "filters": filters_payload,
        "products": top,
        "answer": answer,
        "assistant": assistant,
    }


def _rule_answer(query, results, filters):
    if not results:
        budget = (
            f" under Rp{filters['max_price']:,.0f}"
            if filters.get("max_price")
            else ""
        )
        return (
            f"I couldn't find a live Endorbit listing that matches that request{budget}. "
            "Try a broader description, a different category, or a higher budget."
        )
    count = len(results)
    price_range = [row["product"].price for row in results]
    low, high = min(price_range), max(price_range)
    return (
        f"I found {count} live listing{'s' if count != 1 else ''} on Endorbit that fit "
        f"“{query}”. Prices run from Rp{low:,.0f} to Rp{high:,.0f}. "
        "Each suggestion below is an actual listing published by a marketplace seller — "
        "open one to check its simulated stock and variants."
    )


def _llm_answer(query, results):
    """Optional one-paragraph summary. The LLM never picks, prices or invents items."""
    openrouter_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    deepseek_key = os.getenv("DEEPSEEK_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")

    catalogue = [
        {
            "name": row["product"].name,
            "price": str(row["product"].price),
            "currency": row["product"].currency,
            "rating": float(row["product"].rating_average),
            "seller": row["product"].seller.display_name,
        }
        for row in results
    ]
    prompt = (
        "You are Endorbit's marketplace shopping assistant. A visitor asked: "
        f"“{query}”. The real listings retrieved are: {json.dumps(catalogue)}. "
        "Write a friendly 2–3 sentence answer explaining which listings fit and why. "
        "Only mention products, prices and ratings from the JSON. Never invent items, "
        "never claim real payment or delivery, and make clear this is a simulation. "
        "Do not use markdown."
    )

    if openrouter_key:
        return _openrouter_llm_answer(openrouter_key, prompt)
    if deepseek_key:
        base_url = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com").rstrip("/")
        if not base_url.endswith("/v1"):
            base_url = base_url + "/v1"
        api_key = deepseek_key
        model = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")
    elif openai_key:
        base_url = "https://api.openai.com/v1"
        api_key = openai_key
        model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    else:
        return None

    try:
        response = requests.post(
            f"{base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.4,
                "max_tokens": 220,
            },
            timeout=8,
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"].strip()
        return content[:1200] or None
    except Exception:  # noqa: BLE001
        return None


def _openrouter_llm_answer(api_key, prompt):
    """Try a shuffled free-model pool; listing data remains the source of truth."""
    base_url = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/")
    shuffle = os.getenv("OPENROUTER_SHUFFLE_FREE_MODELS", "true").strip().lower() in {
        "1", "true", "yes", "on"
    }
    preferred = os.getenv("OPENROUTER_MODEL", "").strip()
    if shuffle:
        configured_pool = os.getenv("OPENROUTER_FREE_MODELS", "").strip()
        pool = (
            [model.strip() for model in configured_pool.split(",") if model.strip()]
            if configured_pool
            else list(DEFAULT_OPENROUTER_FREE_MODELS)
        )
        pool = [model for model in pool if model == "openrouter/free" or model.endswith(":free")]
        if not pool:
            pool = ["openrouter/free"]
        random.shuffle(pool)
        models = pool
    else:
        models = [preferred or "openrouter/free"]

    try:
        attempts = max(1, int(os.getenv("OPENROUTER_MAX_MODEL_ATTEMPTS", "3")))
    except ValueError:
        attempts = 3

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": os.getenv("SITE_BASE_URL", "https://endorbit.nevatal.id"),
        "X-Title": "Endorbit Marketplace",
    }
    for model in models[:attempts]:
        try:
            response = requests.post(
                f"{base_url}/chat/completions",
                headers=headers,
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.4,
                    "max_tokens": 220,
                },
                timeout=8,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"].strip()
            if content:
                return content[:1200]
        except Exception:  # noqa: BLE001
            continue
    return None
