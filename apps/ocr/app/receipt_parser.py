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
    "subtotal", "grand total", "total", "tax", "gst", "vat",
    "discount", "cash", "change", "balance", "amount due",
    "payment", "card", "upi", "store #", "store number",
    "transaction", "receipt number", "receipt no", "invoice",
    "cashier", "terminal",
]

CURRENCY_PATTERN = r"[$₹€£]?\s*"


def parse_receipt(raw_text: str) -> dict:
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]

    return {
        "merchant": extract_merchant(lines),
        "purchaseDate": extract_date(raw_text),
        "totalAmount": extract_total(lines),
        "items": extract_items(lines),
	"currencyCode": detect_currency(raw_text),
    }


def extract_merchant(lines: list):
    for line in lines:
        lower = line.lower()

        if any(word in lower for word in [
            "receipt", "invoice", "store #", "transaction",
            "cashier", "terminal", "phone", "address", "date:"
        ]):
            continue

        if re.search(r"[a-zA-Z]{3,}", line):
            merchant = re.sub(r"^[^a-zA-Z]+", "", line)
            merchant = re.sub(r"\s+", " ", merchant).strip(" :-|.'")
            return merchant[:120] if merchant else None

    return None


def extract_date(text: str):
    patterns = [
        r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b",
        r"\b\d{4}[/-]\d{1,2}[/-]\d{1,2}\b",
        r"\b\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b",
        r"\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}\b",
    ]

    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)

        if match:
            try:
                return date_parser.parse(
                    match.group(),
                    dayfirst=True
                ).date().isoformat()
            except (ValueError, OverflowError):
                continue

    return None


def extract_total(lines: list):
    amount_pattern = r"[-+]?\d[\d,]*(?:\.\d{1,2})?"

    for keyword in TOTAL_KEYWORDS:
        for line in reversed(lines):
            lower = line.lower()

            if keyword not in lower or "subtotal" in lower:
                continue

            amounts = re.findall(amount_pattern, line)

            if amounts:
                try:
                    return float(amounts[-1].replace(",", ""))
                except ValueError:
                    pass

    return None


def extract_items(lines: list) -> list:
    items = []

    for line in lines:
        lower = line.lower()

        if any(keyword in lower for keyword in SKIP_ITEM_KEYWORDS):
            continue

        cleaned = line.strip(" |;:")

        # Find readable decimal prices.
        amounts = re.findall(
            r"(?<!\d)(\d[\d,]*\.\d{1,2})(?!\d)",
            cleaned
        )

        if not amounts:
            continue

        price = float(amounts[-1].replace(",", ""))

        # Remove prices and common OCR quantity markers.
        name = re.sub(
            r"\d[\d,]*\.\d{1,2}",
            "",
            cleaned
        )

        # Remove common OCR quantity and barcode noise.
        name = re.sub(r"\bBA\d+\b", "", name, flags=re.IGNORECASE)
        name = name.strip(" :-|.'")
        name = re.sub(r"\s+\d+\s*$", "", name)
        name = re.sub(r"\s+", " ", name)

        name = re.sub(r"^[^a-zA-Z]+", "", name)
        name = name.strip(" :-|.'")

        if len(name) < 2 or not re.search(r"[a-zA-Z]", name):
            continue

        if any(keyword in name.lower() for keyword in SKIP_ITEM_KEYWORDS):
            continue

        items.append({
            "name": name,
            "price": price,
            "quantity": None,
        })

    return items


def detect_currency(text: str):
    upper_text = text.upper()

    explicit_codes = {
        "INR": r"\bINR\b",
        "USD": r"\bUSD\b",
        "EUR": r"\bEUR\b",
        "GBP": r"\bGBP\b",
    }

    for code, pattern in explicit_codes.items():
        if re.search(pattern, upper_text):
            return code

    if "₹" in text:
        return "INR"

    if "€" in text:
        return "EUR"

    if "£" in text:
        return "GBP"

    if "$" in text:
        return "USD"

    return None

