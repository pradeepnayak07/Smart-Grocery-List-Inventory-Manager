import io
import os
import shutil
from pathlib import Path

import pytesseract
from PIL import Image, ImageOps, UnidentifiedImageError


# Use environment configuration first, then PATH, then Windows default.
configured_tesseract = os.getenv("TESSERACT_CMD")

if configured_tesseract:
    pytesseract.pytesseract.tesseract_cmd = configured_tesseract
else:
    detected_tesseract = shutil.which("tesseract")

    if detected_tesseract:
        pytesseract.pytesseract.tesseract_cmd = detected_tesseract
    else:
        windows_tesseract = Path(
            r"C:\Program Files\Tesseract-OCR\tesseract.exe"
        )

        if windows_tesseract.exists():
            pytesseract.pytesseract.tesseract_cmd = str(
                windows_tesseract
            )


def extract_text(image_bytes: bytes) -> dict:
    try:
        image = Image.open(io.BytesIO(image_bytes))
        image = ImageOps.exif_transpose(image)
        image.verify()

        image = Image.open(io.BytesIO(image_bytes))
        image = ImageOps.exif_transpose(image)
        image = image.convert("RGB")

        # Improve image readability before OCR.
        image = ImageOps.grayscale(image)
        image = ImageOps.autocontrast(image)

        if image.width < 1500:
            scale = 1500 / image.width
            image = image.resize(
                (1500, int(image.height * scale))
            )

        extracted_text = pytesseract.image_to_string(
            image,
            lang="eng",
            config="--oem 3 --psm 6",
        )

        return {
            "rawText": extracted_text.strip(),
        }

    except UnidentifiedImageError:
        raise ValueError("Uploaded file is not a valid image.")

    except pytesseract.TesseractNotFoundError:
        raise RuntimeError(
            "Tesseract OCR executable was not found. "
            "Install Tesseract or configure TESSERACT_CMD."
        )

    except pytesseract.TesseractError as error:
        raise RuntimeError(f"OCR processing failed: {error}")