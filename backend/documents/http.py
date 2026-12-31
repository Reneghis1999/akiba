from django.http import HttpResponse


def _download(content: bytes, content_type: str, filename: str) -> HttpResponse:
    response = HttpResponse(content, content_type=content_type)
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response["Cache-Control"] = "no-store"
    return response


def pdf_response(content: bytes, filename: str) -> HttpResponse:
    return _download(content, "application/pdf", filename)


def csv_response(text: str, filename: str) -> HttpResponse:
    # The BOM makes Excel read accents correctly.
    return _download(("\ufeff" + text).encode("utf-8"), "text/csv; charset=utf-8", filename)
