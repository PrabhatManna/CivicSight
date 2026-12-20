import base64
import io
from typing import Optional

from PIL import Image, ImageOps

from app.config import Settings
from app.models.issue import AnalyzeResponse
from app.services.gemini_router import get_gemini_router

SYSTEM_INSTRUCTION = """You are CivicSight's municipal infrastructure inspection AI.
Examine the provided photograph (and optional citizen voice note) carefully and respond strictly using the required JSON schema.

Rules:
1. Authenticity check (`is_civic_issue`):
   - Set `is_civic_issue` to true ONLY if the image genuinely shows an outdoor or public civic infrastructure issue such as: road pothole, open manhole, damaged/cracked road, accumulated public garbage/illegal dumping, waterlogging/street flooding, broken/leaning/non-functional streetlight, blocked/overflowing/broken drainage, or another genuine public infrastructure hazard.
   - Set `is_civic_issue` to false for selfies, indoor home/office rooms, food, pets, documents, menus, screenshots, blank/abstract graphics, logos, or normal clean undamaged roads/scenes. When false, provide a clear, polite `rejection_reason`, set `category` to "other", `severity` to "Low", `visible_evidence` to an empty list or brief visual cue describing what was actually seen, `safety_reasoning` to "No public infrastructure hazard detected.", `recommended_action` to "No municipal action required; capture a clear photo of an outdoor civic issue.", and `description` to a brief factual note explaining why it is not a civic issue.
2. Classification (`category`):
   - Choose exactly one: "pothole", "road damage", "garbage", "waterlogging", "broken streetlight", "drainage issue", or "other".
3. Factual description (`description`):
   - Write 1–2 concise, objective sentences describing strictly what is visibly present. If the citizen provided a voice note, incorporate relevant non-visual context only if consistent with the photo.
4. Severity (`severity`) & reasoning (`severity_reasoning`):
   - High: Immediate safety hazard (deep pothole in traffic lane, open drain/manhole, severe flooding, fallen pole/live wire risk, major road collapse).
   - Medium: Significant disruption, growing hazard, or public health concern (moderate pothole, large garbage dump, localized waterlogging, broken streetlight reducing night visibility).
   - Low: Minor cosmetic/maintenance issue with minimal immediate hazard.
   - Explain the concrete reasoning in `severity_reasoning`.
5. Safety reasoning (`safety_reasoning`):
   - Provide 1 concise sentence explaining the specific public safety, pedestrian/vehicular, health, or infrastructure risk supporting the severity.
6. Recommended action (`recommended_action`):
   - Provide 1 concise, practical municipal inspection or maintenance action (e.g., "Dispatch road maintenance crew for cold-mix asphalt patching and place warning cones.").
7. Visible evidence (`visible_evidence`):
   - Provide 2–5 short, specific visual cues directly observable in the image (e.g., "jagged asphalt edges", "exposed gravel sub-base", "standing water in depression").
8. Confidence (`confidence`):
   - Return a calibrated float between 0.0 and 1.0 reflecting visual clarity and certainty.
9. CRITICAL: Never invent, infer, or guess GPS coordinates, street addresses, ward numbers, or facts not visible in the image or stated by the citizen.
"""

MAX_IMAGE_DIMENSION = 2048


def _normalize_image(image_bytes: bytes, mime_type: str) -> tuple[bytes, str]:
    """Orient and downscale oversized images for faster, reliable Gemini analysis."""
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            w, h = img.size
            if max(w, h) <= MAX_IMAGE_DIMENSION:
                return image_bytes, mime_type

            img.thumbnail((MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION), Image.Resampling.LANCZOS)
            out = io.BytesIO()
            if mime_type == "image/png":
                img.save(out, format="PNG", optimize=True)
                return out.getvalue(), "image/png"
            if mime_type == "image/webp":
                img.save(out, format="WEBP", quality=88)
                return out.getvalue(), "image/webp"
            if img.mode in ("RGBA", "P"):
                img = img.convert("RGB")
            img.save(out, format="JPEG", quality=88)
            return out.getvalue(), "image/jpeg"
    except Exception:
        # If Pillow cannot decode metadata/resize, pass the validated original bytes through
        return image_bytes, mime_type


def analyze_civic_image(
    image_bytes: bytes,
    mime_type: str,
    settings: Settings,
    voice_description: Optional[str] = None,
    model_mode: str = "auto",
) -> AnalyzeResponse:
    processed_bytes, out_mime = _normalize_image(image_bytes, mime_type)
    image_b64 = base64.b64encode(processed_bytes).decode("utf-8")

    user_text = (
        "Inspect this image for genuine civic infrastructure issues and return "
        "the structured JSON assessment."
    )
    if voice_description:
        user_text += f"\n\nCitizen note (use only if consistent with the photo): {voice_description}"

    return get_gemini_router().analyze_image(
        image_b64=image_b64,
        out_mime=out_mime,
        system_instruction=SYSTEM_INSTRUCTION,
        user_text=user_text,
        settings=settings,
        model_mode=model_mode,
    )
