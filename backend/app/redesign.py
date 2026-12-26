from PIL import Image, ImageDraw, ImageOps


def read_color(text):
    r, g, b, a = text[5:-1].split(",")
    return (int(r), int(g), int(b)), float(a)


def make_preview(photo_path, regions, materials, output_path):
    photo = ImageOps.exif_transpose(Image.open(photo_path)).convert("RGB")
    result = photo.copy()

    for region in regions:
        material = next((m for m in materials if m["id"] == region["materialId"]), None)
        if material is None:
            continue

        points = [(p["x"], p["y"]) for p in region["points"]]
        mask = Image.new("L", photo.size, 0)
        draw = ImageDraw.Draw(mask)

        if region["type"] == "Railing":
            draw.line(points, fill=255, width=max(3, photo.width // 150))
        else:
            draw.polygon(points, fill=255)

        for other in regions:
            if other["type"] == "Window":
                draw.polygon([(p["x"], p["y"]) for p in other["points"]], fill=0)

        color, strength = read_color(material["color"])
        paint = Image.new("RGB", photo.size, color)
        tinted = Image.blend(result, paint, strength)
        result = Image.composite(tinted, result, mask)

    result.save(output_path)