from pathlib import Path

from docx import Document
from docx.table import Table as DocxTable
from docx.text.paragraph import Paragraph
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    PageBreak,
    PageTemplate,
    Paragraph as PdfParagraph,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.pdfbase.pdfmetrics import stringWidth
import pypdfium2 as pdfium


ROOT = Path(r"C:\Users\izyan\CTF\Bounty Things\doc-output")
DOCX = ROOT / "Taskrypt_Website_System_Documentation.docx"
PDF = ROOT / "taskrypt-documentation" / "fallback-preview.pdf"
PAGES = ROOT / "taskrypt-documentation" / "fallback-pages"


def block_items(parent):
    body = parent.element.body
    for child in body.iterchildren():
        if child.tag.endswith("}p"):
            yield Paragraph(child, parent)
        elif child.tag.endswith("}tbl"):
            yield DocxTable(child, parent)


styles = getSampleStyleSheet()
body = ParagraphStyle(
    "BodyTaskrypt", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=9.2, leading=13, textColor=colors.HexColor("#30343b"),
    spaceAfter=6,
)
h1 = ParagraphStyle(
    "H1Taskrypt", parent=styles["Heading1"], fontName="Helvetica-Bold",
    fontSize=19, leading=23, textColor=colors.HexColor("#111827"),
    spaceBefore=12, spaceAfter=8, keepWithNext=True,
)
h2 = ParagraphStyle(
    "H2Taskrypt", parent=styles["Heading2"], fontName="Helvetica-Bold",
    fontSize=12.5, leading=16, textColor=colors.HexColor("#1f2937"),
    spaceBefore=8, spaceAfter=5, keepWithNext=True,
)
title = ParagraphStyle(
    "TitleTaskrypt", parent=styles["Title"], fontName="Helvetica-Bold",
    fontSize=34, leading=38, textColor=colors.HexColor("#123c69"),
    alignment=TA_LEFT, spaceAfter=8,
)
cell = ParagraphStyle(
    "CellTaskrypt", parent=body, fontSize=7.6, leading=10, spaceAfter=0,
)
cell_header = ParagraphStyle(
    "CellHeaderTaskrypt", parent=cell, fontName="Helvetica-Bold",
    textColor=colors.white,
)


def safe(text):
    return (text or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")


def header_footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#dbe1e8"))
    canvas.setLineWidth(0.5)
    canvas.line(0.7 * inch, 10.38 * inch, 7.8 * inch, 10.38 * inch)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(colors.HexColor("#667085"))
    canvas.drawString(0.7 * inch, 10.48 * inch, "TASKRYPT  WEBSITE SYSTEM DOCUMENTATION")
    page = str(canvas.getPageNumber())
    canvas.drawRightString(7.8 * inch, 0.35 * inch, page)
    canvas.restoreState()


docx = Document(DOCX)
frame = Frame(0.7 * inch, 0.55 * inch, 7.1 * inch, 9.65 * inch, id="main")
pdf = BaseDocTemplate(str(PDF), pagesize=LETTER, leftMargin=0.7 * inch, rightMargin=0.7 * inch, topMargin=0.7 * inch, bottomMargin=0.62 * inch)
pdf.addPageTemplates(PageTemplate(id="all", frames=[frame], onPage=header_footer))

story = []
title_seen = 0
for item in block_items(docx):
    if isinstance(item, Paragraph):
        text = item.text.strip()
        if not text:
            story.append(Spacer(1, 4))
            continue
        name = item.style.name
        if name == "Title":
            title_seen += 1
            story.append(Spacer(1, 1.0 * inch if title_seen == 1 else 0.02 * inch))
            story.append(PdfParagraph(safe(text), title))
        elif name == "Heading 1":
            if text == "Reader Guide":
                story.append(PageBreak())
            story.append(PdfParagraph(safe(text), h1))
        elif name == "Heading 2":
            story.append(PdfParagraph(safe(text), h2))
        else:
            story.append(PdfParagraph(safe(text), body))
    else:
        data = []
        max_cols = max((len(row.cells) for row in item.rows), default=1)
        for ri, row in enumerate(item.rows):
            vals = [PdfParagraph(safe(c.text.strip()), cell_header if ri == 0 else cell) for c in row.cells]
            vals += [PdfParagraph("", cell)] * (max_cols - len(vals))
            data.append(vals)
        if data:
            available = 7.1 * inch
            widths = [available / max_cols] * max_cols
            table = Table(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
            table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#123c69")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#f5f8fb")),
                ("GRID", (0, 0), (-1, -1), 0.45, colors.HexColor("#cfd7e1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.extend([Spacer(1, 4), table, Spacer(1, 7)])

pdf.build(story)

PAGES.mkdir(parents=True, exist_ok=True)
rendered = pdfium.PdfDocument(str(PDF))
for i in range(len(rendered)):
    page = rendered[i]
    bitmap = page.render(scale=1.35)
    bitmap.to_pil().save(PAGES / f"page-{i + 1:03d}.png")
print(f"{PDF}|pages={len(rendered)}")
