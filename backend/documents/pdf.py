"""PDF receipts and statements, drawn from recorded transactions only."""

import io
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from xml.sax.saxutils import escape

from django.utils import timezone
from reportlab.lib.colors import Color, HexColor, white
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table, TableStyle

from core.money import NBSP, format_amount, format_fcfa
from transactions.models import TRANSFERS, Transaction, TransactionType

from .services import Statement

FONT_DIR = Path(__file__).resolve().parent / "fonts"
MINUS = "\u2212"
SANS, BOLD, MONO, FALLBACK = "PlexSans", "PlexSans-SemiBold", "PlexMono", "NotoSans"

INK = HexColor("#0F172A")
INK_SOFT = HexColor("#475569")
LINE = HexColor("#CBD5E1")
ROYAL = HexColor("#1E3A8A")
GOLD = HexColor("#F2BE4B")
BRASS = HexColor("#A16207")
SKY = HexColor("#C3D0F2")
BRASS_WASH = HexColor("#FBF1DC")


@lru_cache(maxsize=1)
def _register_fonts() -> None:
    pdfmetrics.registerFont(TTFont(SANS, FONT_DIR / "IBMPlexSans-Regular.ttf"))
    pdfmetrics.registerFont(TTFont(BOLD, FONT_DIR / "IBMPlexSans-SemiBold.ttf"))
    pdfmetrics.registerFont(TTFont(MONO, FONT_DIR / "IBMPlexMono-Regular.ttf"))
    pdfmetrics.registerFont(TTFont(FALLBACK, FONT_DIR / "NotoSans-Regular.ttf"))
    pdfmetrics.registerFontFamily(SANS, normal=SANS, bold=BOLD, italic=SANS, boldItalic=BOLD)


def _font_for(text: str, font: str) -> str:
    """``font``, or the fallback when it lacks a character (Ewe letters such as ɔ or ɖ in names)."""
    glyphs = pdfmetrics.getFont(font).face.charToGlyph
    return font if all(ord(char) in glyphs for char in text) else FALLBACK


def _moment(value) -> str:
    return timezone.localtime(value).strftime("%d/%m/%Y à %H:%M:%S")


@dataclass(frozen=True)
class _Kind:
    title: str
    amount_label: str
    term: str
    colour: Color
    label_colour: Color


# Same colours as on screen. A transfer is ink: no cash changes hands.
KINDS = {
    TransactionType.DEPOSIT: _Kind("dépôt", "Montant déposé", "Dépôt", ROYAL, SKY),
    TransactionType.WITHDRAWAL: _Kind("retrait", "Montant retiré", "Retrait", BRASS, BRASS_WASH),
    TransactionType.TRANSFER_OUT: _Kind("transfert", "Montant envoyé", "Transfert envoyé", INK, SKY),
    TransactionType.TRANSFER_IN: _Kind("transfert", "Montant reçu", "Transfert reçu", INK, SKY),
}


def _draw_brand(c: Canvas, x: float, y: float, size: float = 9 * mm) -> None:
    """The AKIBA mark (same geometry as the SVG logo) and the name; (x, y) is the top left corner."""
    unit = size / 32
    c.saveState()
    c.translate(x, y)
    c.scale(unit, -unit)
    c.setFillColor(ROYAL)
    c.roundRect(0, 0, 32, 32, 6, stroke=0, fill=1)
    c.setStrokeColor(white)
    c.setLineWidth(3.4)
    c.setLineCap(2)
    path = c.beginPath()
    path.moveTo(8, 24.5)
    path.lineTo(16, 7)
    path.lineTo(24, 24.5)
    c.drawPath(path, stroke=1, fill=0)
    c.setFillColor(GOLD)
    c.rect(10, 17.2, 12, 3.2, stroke=0, fill=1)
    c.restoreState()
    c.setFillColor(INK)
    c.setFont(BOLD, 14)
    c.drawString(x + size + 3 * mm, y - size / 2 - 5, "AKIBA")


def _set_fitting_font(c: Canvas, text: str, font: str, size: float, width: float) -> None:
    """Selects a font that has every character, at the largest size up to ``size`` that fits in ``width``."""
    font = _font_for(text, font)
    needed = pdfmetrics.stringWidth(text, font, size)
    c.setFont(font, size if needed <= width else size * width / needed)


def _draw_equation(c: Canvas, x: float, y: float, width: float, terms: list[tuple], *, size: float) -> None:
    """Balance check in one row: before, movement(s), after. ``terms`` are (operator, label, value, colour, note)."""
    gap = 7 * mm
    column = (width - gap * (len(terms) - 1)) / len(terms)
    for index, (operator, label, value, colour, note) in enumerate(terms):
        left = x + index * (column + gap)
        if operator:
            c.setFillColor(INK_SOFT)
            c.setFont(SANS, size)
            c.drawCentredString(left - gap / 2, y - 7 * mm - size * 0.35, operator)
        offset = 0
        if colour:
            c.setFillColor(colour)
            c.rect(left, y - 1.2 * mm, 1 * mm, 3 * mm, stroke=0, fill=1)
            offset = 2.2 * mm
        c.setFillColor(INK_SOFT)
        c.setFont(SANS, 8)
        c.drawString(left + offset, y - 0.6 * mm, label)
        c.setFillColor(INK)
        text = format_amount(value)
        _set_fitting_font(c, text, BOLD, size, column)
        c.drawString(left, y - 7 * mm - size * 0.35, text)
        if note:
            c.setFillColor(INK_SOFT)
            _set_fitting_font(c, note, SANS, 7.5, column)
            c.drawString(left, y - 12.5 * mm, note)


# --------------------------------------------------------------- receipt


def receipt_pdf(record: Transaction) -> bytes:
    """One A5 page for a recorded transaction."""
    _register_fonts()
    buffer = io.BytesIO()
    page_width, page_height = A5
    margin = 13 * mm
    width = page_width - 2 * margin
    kind = KINDS[record.transaction_type]
    client = record.wallet.client

    c = Canvas(buffer, pagesize=A5)
    c.setTitle(f"Reçu {record.reference}")
    c.setAuthor("AKIBA")
    c.setSubject(f"Reçu de {kind.title}")

    top = page_height - margin
    _draw_brand(c, margin, top)
    c.setFillColor(INK)
    c.setFont(BOLD, 14)
    c.drawRightString(page_width - margin, top - 4.5 * mm - 1, f"Reçu de {kind.title}")
    c.setFillColor(INK_SOFT)
    c.setFont(MONO, 8.5)
    c.drawRightString(page_width - margin, top - 9.6 * mm, record.reference)

    y = top - 17 * mm
    c.setFillColor(kind.colour)
    c.rect(margin, y - 25 * mm, width, 25 * mm, stroke=0, fill=1)
    c.setFillColor(kind.label_colour)
    c.setFont(SANS, 9)
    c.drawString(margin + 6 * mm, y - 8 * mm, kind.amount_label)
    c.setFillColor(white)
    amount = format_fcfa(record.amount)
    _set_fitting_font(c, amount, BOLD, 26, width - 12 * mm)
    c.drawString(margin + 6 * mm, y - 18.5 * mm, amount)

    y -= 34 * mm
    _draw_equation(c, margin, y, width, [
        ("", "Solde avant (FCFA)", record.balance_before, None, None),
        ("+" if record.is_money_in else MINUS, kind.term, record.amount, ROYAL if record.is_money_in else BRASS, None),
        ("=", "Solde après (FCFA)", record.balance_after, None, None),
    ], size=14)

    y -= 19 * mm
    other_side = []
    if record.transaction_type in TRANSFERS:
        other = record.counterparty
        other_side = [(
            "Expéditeur" if record.is_money_in else "Bénéficiaire",
            f"{other.full_name}, tél. finissant par {other.phone_number[-4:]}", BOLD, 10,
        )]
    rows = [
        ("Client", client.full_name, BOLD, 10),
        ("Téléphone", client.phone_number, SANS, 10),
        *other_side,
        ("Wallet", str(record.wallet_id), MONO, 8),
        ("Date et heure", _moment(record.created_at), SANS, 10),
        ("Agent", record.performed_by.get_full_name(), SANS, 10),
        ("Référence", record.reference, MONO, 9),
    ]
    c.setStrokeColor(LINE)
    c.setLineWidth(0.5)
    for label, value, font, size in rows:
        c.line(margin, y + 6 * mm, page_width - margin, y + 6 * mm)
        c.setFillColor(INK_SOFT)
        c.setFont(SANS, 9)
        c.drawString(margin, y + 1.6 * mm, label)
        c.setFillColor(INK)
        _set_fitting_font(c, value, font, size, width - 30 * mm)
        c.drawRightString(page_width - margin, y + 1.6 * mm, value)
        y -= 8.5 * mm

    c.setFillColor(INK_SOFT)
    c.setFont(SANS, 7.5)
    c.drawString(margin, margin + 3.5 * mm, "Reçu établi à partir de la transaction enregistrée par AKIBA sous cette référence.")
    c.drawString(margin, margin, f"Édité le {_moment(timezone.now())}")
    c.showPage()
    c.save()
    return buffer.getvalue()


# ------------------------------------------------------------- statement


class _NumberedCanvas(Canvas):
    """Writes "Page 1 sur 3" once the number of pages is known."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._pages = []

    def showPage(self):
        self._pages.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._pages)
        for number, state in enumerate(self._pages, start=1):
            self.__dict__.update(state)
            self.setFillColor(INK_SOFT)
            self.setFont(SANS, 7.5)
            self.drawRightString(A4[0] - 15 * mm, 10 * mm, f"Page {number} sur {total}")
            super().showPage()
        super().save()


def statement_pdf(statement: Statement) -> bytes:
    """A4 statement with every operation of the period."""
    _register_fonts()
    buffer = io.BytesIO()
    margin = 15 * mm
    page_width, page_height = A4
    width = page_width - 2 * margin
    client = statement.client
    period = f"Du {statement.date_from:%d/%m/%Y} au {statement.date_to:%d/%m/%Y}"
    first_top = 76 * mm

    def part(transfers) -> str | None:
        return f"dont transferts {format_amount(transfers)}" if transfers else None

    def footer(c: Canvas):
        c.setFillColor(INK_SOFT)
        c.setFont(SANS, 7.5)
        text = f"Édité le {_moment(statement.generated_at)} par {statement.generated_by.get_full_name()}"
        _set_fitting_font(c, text, SANS, 7.5, width - 40 * mm)
        c.drawString(margin, 10 * mm, text)

    def first_page(c: Canvas, _doc):
        c.saveState()
        top = page_height - margin
        _draw_brand(c, margin, top)
        c.setFillColor(INK)
        c.setFont(BOLD, 15)
        c.drawRightString(page_width - margin, top - 4.6 * mm, "Relevé de compte")
        c.setFillColor(INK_SOFT)
        c.setFont(SANS, 9.5)
        c.drawRightString(page_width - margin, top - 9.8 * mm, period)

        y = top - 21 * mm
        c.setFillColor(INK)
        _set_fitting_font(c, client.full_name, BOLD, 13, width)
        c.drawString(margin, y, client.full_name)
        c.setFillColor(INK_SOFT)
        c.setFont(SANS, 9)
        c.drawString(margin, y - 5.5 * mm, client.phone_number)
        c.setFont(MONO, 8)
        c.drawRightString(page_width - margin, y - 5.5 * mm, f"Wallet {statement.wallet.pk}")

        y -= 12 * mm
        c.setStrokeColor(INK)
        c.setLineWidth(0.8)
        c.line(margin, y + 1 * mm, page_width - margin, y + 1 * mm)
        _draw_equation(c, margin, y - 6 * mm, width, [
            ("", "Solde d'ouverture (FCFA)", statement.opening_balance, None, None),
            ("+", f"Entrées ({statement.in_count})", statement.total_in, ROYAL, part(statement.total_transfers_in)),
            (MINUS, f"Sorties ({statement.out_count})", statement.total_out, BRASS, part(statement.total_transfers_out)),
            ("=", "Solde de clôture (FCFA)", statement.closing_balance, None, None),
        ], size=14)
        c.line(margin, y - 21 * mm, page_width - margin, y - 21 * mm)
        footer(c)
        c.restoreState()

    def later_pages(c: Canvas, _doc):
        c.saveState()
        c.setFillColor(INK_SOFT)
        title = f"AKIBA, relevé de compte de {client.full_name}"
        _set_fitting_font(c, title, SANS, 8.5, width - 60 * mm)
        c.drawString(margin, page_height - margin, title)
        c.setFont(SANS, 8.5)
        c.drawRightString(page_width - margin, page_height - margin, period)
        footer(c)
        c.restoreState()

    body = ParagraphStyle("body", fontName=SANS, fontSize=8.5, leading=11, textColor=INK)
    head = ParagraphStyle("head", parent=body, textColor=INK_SOFT, fontSize=8)
    head_right = ParagraphStyle("head-right", parent=head, alignment=TA_RIGHT)

    def cell(text: str) -> Paragraph:
        return Paragraph(f'<font name="{_font_for(text, SANS)}">{escape(text)}</font>', body)

    rows = [[
        Paragraph("Date", head), Paragraph("Référence", head), Paragraph("Opération", head), Paragraph("Agent", head),
        Paragraph("Entrée", head_right), Paragraph("Sortie", head_right), Paragraph("Solde", head_right),
    ]]
    for record in statement.transactions:
        amount = format_amount(record.amount)
        rows.append([
            timezone.localtime(record.created_at).strftime(f"%d/%m/%Y{NBSP}%H:%M"),
            record.reference,
            cell(record.description),
            cell(record.performed_by.get_full_name()),
            amount if record.is_money_in else "",
            "" if record.is_money_in else amount,
            format_amount(record.balance_after),
        ])

    table = Table(rows, colWidths=[28 * mm, 28 * mm, 30 * mm, width - 155 * mm, 23 * mm, 23 * mm, 23 * mm], repeatRows=1)
    table.setStyle(TableStyle([
        ("FONT", (0, 1), (-1, -1), SANS, 8.5),
        ("FONT", (1, 1), (1, -1), MONO, 7.8),
        ("FONT", (6, 1), (6, -1), BOLD, 8.5),
        ("TEXTCOLOR", (0, 1), (-1, -1), INK),
        ("ALIGN", (4, 0), (-1, -1), "RIGHT"),
        ("LEFTPADDING", (4, 0), (-1, -1), 2),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, LINE),
        ("LEFTPADDING", (0, 0), (0, -1), 0),
        ("RIGHTPADDING", (-1, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))

    if statement.transactions:
        story = [table]
    else:
        story = [Spacer(1, 4 * mm), Paragraph("Aucune opération sur cette période.", body)]

    bottom = 17 * mm
    doc = BaseDocTemplate(buffer, pagesize=A4, title=f"Relevé de compte {client.full_name}", author="AKIBA", subject=period)
    doc.addPageTemplates([
        PageTemplate(id="first", autoNextPageTemplate="later", onPage=first_page, frames=[
            Frame(margin, bottom, width, page_height - first_top - bottom, 0, 0, 0, 0),
        ]),
        PageTemplate(id="later", onPage=later_pages, frames=[
            Frame(margin, bottom, width, page_height - margin - 6 * mm - bottom, 0, 0, 0, 0),
        ]),
    ])
    doc.build(story, canvasmaker=_NumberedCanvas)
    return buffer.getvalue()
