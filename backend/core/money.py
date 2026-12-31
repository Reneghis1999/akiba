"""Display of FCFA amounts in messages and documents. Never used for calculations."""

from decimal import Decimal

NBSP = "\u00a0"


def format_amount(value: Decimal) -> str:
    """``Decimal("75000.00")`` → ``75 000``; decimals are shown only when there are some."""
    value = Decimal(value).quantize(Decimal("0.01"))
    integer, cents = f"{abs(value):,.2f}".split(".")
    text = integer.replace(",", NBSP)
    if cents != "00":
        text += f",{cents}"
    return f"\u2212{text}" if value < 0 else text


def format_fcfa(value: Decimal) -> str:
    return f"{format_amount(value)}{NBSP}FCFA"
