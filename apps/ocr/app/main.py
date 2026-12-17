from fastapi import FastAPI, File, HTTPException, UploadFile

from app.ocr_service import extract_text
from app.receipt_parser import parse_receipt


app = FastAPI(
    title="Smart Grocery OCR Service",
    description="Receipt image scanning and text extraction API",
    version="1.0.0",
)

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "receipt-ocr",
    }


@app.post("/receipts/scan")
async def scan_receipt(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only JPEG, PNG and WEBP images are supported.",
        )

    image_bytes = await file.read(MAX_FILE_SIZE + 1)

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty.",
        )

    if len(image_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image size must not exceed 10 MB.",
        )

    try:
        ocr_result = extract_text(image_bytes)
        raw_text = ocr_result["rawText"]

        if not raw_text:
            raise HTTPException(
                status_code=422,
                detail="No readable text found in the receipt.",
            )

        parsed_data = parse_receipt(raw_text)

        return {
            "success": True,
            "message": "Receipt scanned successfully.",
            "reviewRequired": True,
            "rawText": raw_text,
            "receipt": parsed_data,
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except RuntimeError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )