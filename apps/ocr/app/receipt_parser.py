import re
from dateutil import parser as date_parser


TOTAL_KEYWORDS = [
    "grand total",
    "total amount",
    "amount due",
    "net amount",
    "bill total",
    "total",
]

SKIP_ITEM_KEYWORDS = [
    "subtotal",
    "grand total",
    "total",
    "tax",
    "gst",
    "discount",
    "cash",
    "change",
    "balance",
    "amount due",
    "payment",
    "card",
    "upi",
]


def parse_receipt(raw_text: str) -> dict:
    lines = [
        line.strip()
        for line in raw_text.splitlines()
        if line.strip()
    ]

    merchant = lines[0] if lines else None

    purchase_date = extract_date(raw_text)
    total_amount = extract_total(lines)
    items = extract_items(lines)

    return {
        "merchant": merchant,
        "purchaseDate": purchase_date,
        "totalAmount": total_amount,
        "items": items,
    }


def extract_date(text: str):
    date_patterns = [
        r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b",
        r"\b\d{4}[/-]\d{1,2}[/-]\d{1,2}\b",
    ]

    for pattern in date_patterns:
        match = re.search(pattern, text)

        if match:
            try:
                parsed = date_parser.parse(
                    match.group(),
                    dayfirst=True,
                    fuzzy=True,
                )
                return parsed.date().isoformat()
            except (ValueError, OverflowError):
                continue

    return None


def extract_total(lines: list):
    amount_pattern = r"[-+]?\d[\d,]*(?:\.\d{1,2})?"

    for line in reversed(lines):
        lower_line = line.lower()

        if any(keyword in lower_line for keyword in TOTAL_KEYWORDS):
            amounts = re.findall(amount_pattern, line)

            if amounts:
                try:
                    return float(amounts[-1].replace(",", ""))
                except ValueError:
                    continue

    return None


def extract_items(lines: list) -> list:
    items = []

    amount_pattern = r"(\d[\d,]*(?:\.\d{1,2})?)\s*$"

    for line in lines:
        lower_line = line.lower()

        if any(
            keyword in lower_line
            for keyword in SKIP_ITEM_KEYWORDS
        ):
            continue

        match = re.search(amount_pattern, line)

        if not match:
            continue

        name = line[:match.start()].strip(" :-.")

        if len(name) < 2:
            continue

        try:
            price = float(match.group(1).replace(",", ""))
        except ValueError:
            continue

        items.append({
            "name": name,
            "price": price,
            "quantity": None,
        })

    return items