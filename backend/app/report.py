from datetime import date
from io import BytesIO
from xml.sax.saxutils import escape

from PIL import Image as Photo, ImageOps
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Table


def picture(path):
    img = ImageOps.exif_transpose(Photo.open(path)).convert("RGB")
    img.thumbnail((1200, 1200))
    data = BytesIO()
    img.save(data, "JPEG")
    data.seek(0)
    scale = min(440 / img.width, 280 / img.height)
    return Image(data, width=img.width * scale, height=img.height * scale)


def make_report(project, photo_path, preview_path, output_path):
    styles = getSampleStyleSheet()
    heading = styles["Heading2"]
    normal = styles["Normal"]

    rows = [["Section", "Material", "Size", "Quantity", "Material Rs", "Labour Rs", "Total Rs"]]
    for i in project["estimate"]["items"]:
        unit = "ft" if i["unit"] == "running ft" else "sq ft"
        rows.append([i["section"], i["material"], f'{i["size"]} {unit}',
                     f'{i["quantity"]} {i["unit"]}', i["material_cost"],
                     i["labour_cost"], i["total"]])

    table = Table(rows, colWidths=[60, 80, 70, 75, 55, 50, 55])
    table.setStyle([("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
                    ("FONTSIZE", (0, 0), (-1, -1), 8)])

    rate_rows = [["Section", "Rate Rs", "Labour Rs", "Coats", "Coverage", "Wastage"]]
    for i in project["estimate"]["items"]:
        unit = "ft" if i["unit"] == "running ft" else "sq ft"
        rate_rows.append([i["section"],
                          f'{i.get("rate", "-")} per {i["unit"]}',
                          f'{i.get("labour_rate", "-")} per {unit}',
                          i.get("coats", "-"),
                          i.get("coverage", "-"),
                          f'{i.get("waste", 0) * 100:.0f}%'])

    rate_table = Table(rate_rows)
    rate_table.setStyle([("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                         ("FONTSIZE", (0, 0), (-1, -1), 8)])

    story = [
        Paragraph("Exterior Renovation Report", styles["Title"]),
        Paragraph(f'Project: {escape(project["name"])} (ID {project["id"]})', normal),
        Paragraph(f"Date: {date.today()}", normal),
        Paragraph("Before", heading),
        picture(photo_path),
        Paragraph("After (concept preview)", heading),
        picture(preview_path),
        Paragraph("Materials, quantities and cost", heading),
        table,
        Paragraph(f'Grand total: Rs {project["estimate"]["grand_total"]}', heading),
        Paragraph("Rates and wastage used", heading),
        rate_table,
        Paragraph("Assumptions and limitations", heading),
        Paragraph(f'Reference width used: {project["feet"]} ft (entered or assumed).', normal),
        Paragraph("Sizes are estimates from one photo. Rates are sample values. "
                  "The preview is a concept only. This is not a construction quotation.", normal),
    ]
    SimpleDocTemplate(output_path).build(story)