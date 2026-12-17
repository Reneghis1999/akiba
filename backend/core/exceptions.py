"""Uniform API errors.

Every error body has a ``detail`` message. Business errors also carry a
stable machine ``code`` (e.g. ``insufficient_funds``) the frontend can rely on.
Field validation errors keep DRF's ``{"field": ["message"]}`` shape.
"""

from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.views import exception_handler


class BusinessError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Opération refusée."
    default_code = "business_error"

    def __init__(self, detail=None, code=None, status_code=None):
        if status_code is not None:
            self.status_code = status_code
        super().__init__(detail=detail, code=code)


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    if isinstance(data, dict) and "detail" in data and "code" not in data:
        codes = exc.get_codes() if isinstance(exc, APIException) else None
        if isinstance(codes, str):
            data["code"] = codes
    return response
