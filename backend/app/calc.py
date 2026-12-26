from math import dist

def polygon_area(p):
    total = 0
    for i in range(len(p)):
        x1, y1 = p[i - 1]
        x2, y2 = p[i]
        total += x1 * y2 - x2 * y1
    return abs(total) / 2


def line_length(p):
    return sum(dist(p[i], p[i + 1]) for i in range(len(p) - 1))

def estimate_item(size, m):
    coats = m.get("coats", 1)
    coverage = m.get("coverage", 1)
    waste = m.get("waste", 0.10)

    quantity = size * coats / coverage * (1 + waste)
    material_cost = round(quantity * m["rate"])
    labour_cost = round(size * m["labour_rate"])

    return {
        "size": round(size, 1),
        "quantity": round(quantity, 1),
        "material_cost": material_cost,
        "labour_cost": labour_cost,
        "total": material_cost + labour_cost,
        "rate": m["rate"],
        "labour_rate": m["labour_rate"],
        "coats": coats,
        "coverage": coverage,
        "waste": waste,
    }