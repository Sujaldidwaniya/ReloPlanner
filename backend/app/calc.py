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