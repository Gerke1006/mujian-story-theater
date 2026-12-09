"""Export the neutral geometry used for wardrobe image references (requires Pillow)."""

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'public/art/rig'
OUTPUT = ROOT / 'docs/reference/body-model'
RIG = json.loads((ROOT / 'src/anchors.json').read_text(encoding='utf-8'))
SIZE = tuple(RIG['poseReference']['canvas'])
ORIGIN = RIG['poseReference']['origin']
SCALE = 2

# Elbow, wrist and mitten centre for the near arm, followed by those for the far arm.
# These are the projected joint positions in the existing action canvas.
ARMS = {
    'male': {
        'standing': ((104, 433), (105, 535), (105, 558), (277, 434), (286, 530), (289, 553)),
        'wave': ((111, 439), (127, 540), (133, 567), (310, 442), (334, 352), (343, 322)),
        'explain': ((105, 436), (123, 425), (146, 436), (317, 449), (378, 432), (409, 430)),
        'point': ((103, 443), (119, 526), (125, 554), (325, 407), (425, 370), (456, 364)),
        'folded': ((135, 431), (250, 400), (274, 396), (283, 439), (199, 400), (174, 392)),
        'hips': ((70, 428), (137, 482), (163, 498), (356, 435), (320, 478), (302, 495)),
        'step': ((104, 451), (146, 478), (167, 474), (318, 440), (297, 429), (294, 416)),
        'chest': ((112, 455), (121, 552), (122, 578), (302, 415), (266, 399), (243, 388)),
        'think': ((160, 451), (232, 306), (258, 280), (306, 444), (216, 471), (191, 469)),
        'cover': ((113, 454), (122, 551), (124, 579), (297, 389), (276, 310), (262, 279)),
        'behind': ((106, 443), (159, 487), (175, 499), (284, 438), (249, 492), (228, 500)),
        'fist': ((132, 437), (160, 405), (169, 383), (277, 442), (295, 540), (301, 565)),
        'palms': ((132, 438), (199, 412), (209, 387), (289, 443), (251, 412), (240, 387)),
    },
    'female': {
        'standing': ((107, 445), (109, 534), (112, 560), (265, 445), (281, 531), (285, 555)),
        'wave': ((112, 452), (126, 540), (132, 564), (301, 446), (319, 362), (329, 334)),
        'explain': ((116, 446), (151, 442), (175, 452), (295, 457), (354, 432), (380, 426)),
        'point': ((114, 454), (126, 532), (130, 557), (310, 419), (400, 367), (427, 361)),
        'folded': ((142, 438), (252, 414), (281, 410), (279, 445), (202, 413), (179, 402)),
        'hips': ((83, 447), (135, 498), (158, 514), (325, 448), (304, 499), (286, 514)),
        'step': ((105, 425), (134, 444), (156, 441), (273, 445), (282, 483), (297, 487)),
        'chest': ((111, 458), (121, 553), (124, 577), (286, 415), (265, 391), (247, 375)),
        'think': ((165, 457), (224, 326), (247, 303), (294, 448), (230, 472), (204, 469)),
        'cover': ((111, 452), (121, 550), (125, 574), (282, 406), (261, 320), (247, 289)),
        'behind': ((111, 449), (157, 503), (173, 503), (273, 438), (242, 502), (224, 503)),
        'fist': ((130, 450), (165, 407), (183, 381), (280, 445), (309, 536), (316, 558)),
        'palms': ((141, 451), (205, 411), (214, 384), (278, 454), (247, 411), (239, 384)),
    },
}

PALETTES = {
    'male': ('#b1a498', '#8a7e77', '#c6b7a9', '#a29185'),
    'female': ('#c3b4a8', '#9c8d84', '#d5c6b9', '#ac9b90'),
}


def project(point):
    return tuple(round((v - origin) * SCALE) for v, origin in zip(point, ORIGIN))


def polygon(draw, points, color):
    draw.polygon([project(point) for point in points], fill=color)


def circle(draw, point, radius, color):
    x, y = project(point)
    r = round(radius * SCALE)
    draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def limb(draw, points, radii, fill, shade):
    for start, end, a, b in zip(points, points[1:], radii, radii[1:]):
        sx, sy = start
        ex, ey = end
        distance = math.hypot(ex - sx, ey - sy)
        dx, dy = -(ey - sy) / distance, (ex - sx) / distance
        edge = [(sx + dx * a, sy + dy * a), (ex + dx * b, ey + dy * b)]
        polygon(draw, [*edge, (ex - dx * b, ey - dy * b), (sx - dx * a, sy - dy * a)], fill)
        polygon(
            draw,
            [*edge, (ex + dx * b * 0.40, ey + dy * b * 0.40), (sx + dx * a * 0.34, sy + dy * a * 0.34)],
            shade,
        )
    for point, radius in zip(points, radii):
        circle(draw, point, radius * 0.91, fill)


def mannequin(model, key, pose):
    reference = RIG['models'][model]
    neck = pose['neck']
    dx, dy = (
        value - resting for value, resting in zip(neck, RIG['poseTemplates'][model]['standing']['neck'])
    )
    female = model == 'female'
    base, shade, light, secondary = PALETTES[model]
    head_joint = reference['neck']
    shoulders = [(x + dx + inset, y + dy) for (x, y), inset in zip(reference['shoulders'], (13, -17))]
    waist = (reference['waist'][0] + dx - (15 if key == 'step' else 0), reference['waist'][1] + dy * 0.55)
    hip = (waist[0] + 7, waist[1] + 56)
    legs = []
    for index, foot in enumerate(pose['feet']):
        sx = hip[0] + (-39 if index == 0 else 37)
        fx, fy = foot
        ankle = (fx - (21 if index == 0 else 29), fy - 39)
        if key == 'step':
            ankle = (fx + 4 if index == 0 else fx - 18, fy - 46)
        knee = (
            round(0.64 * sx + 0.36 * ankle[0]) + (8 if index == 1 else -5),
            reference['knees'][index][1] - (7 if key == 'step' and index == 1 else 0),
        )
        legs.append(((sx, hip[1]), knee, ankle, tuple(foot)))
    arm_data = ARMS[model][key]
    arms = [(shoulders[i], *arm_data[i * 3 : i * 3 + 3]) for i in range(2)]
    canvas = Image.new('RGBA', tuple(side * SCALE for side in SIZE))
    draw = ImageDraw.Draw(canvas)
    for index in (1, 0):
        start, knee, ankle, foot = legs[index]
        limb(
            draw,
            (start, knee, ankle),
            (38 if female else 43, 25 if female else 28, 15 if female else 17),
            secondary if index else base,
            shade,
        )
        qx, qy = ankle
        fx, fy = foot
        polygon(
            draw,
            [
                (qx - 15, qy - 3),
                (qx + 12, qy),
                (fx + 31, fy - 15),
                (fx + 34, fy - 5),
                (fx + 23, fy),
                (qx - 19, fy),
                (qx - 20, fy - 13),
            ],
            secondary if index else base,
        )

    cross = key in ('folded', 'hips', 'step', 'chest', 'think', 'cover', 'fist', 'palms')

    def arm(index):
        shoulder, elbow, wrist, hand = arms[index]
        side = base if index == 0 else secondary
        limb(
            draw,
            (shoulder, elbow, wrist),
            (24 if female else 29, 17 if female else 20, 11 if female else 13),
            side,
            shade,
        )
        hx, hy = hand
        wx, wy = wrist
        distance = math.hypot(hx - wx, hy - wy)
        tip = (hx + (hx - wx) * 9 / distance, hy + (hy - wy) * 9 / distance)
        limb(
            draw,
            (wrist, hand, tip),
            (11 if female else 13, 11 if female else 14, 7 if female else 9),
            light,
            base,
        )
        if key in ('wave', 'explain', 'step', 'cover', 'think'):
            circle(draw, (hx - (hy - wy) * 10 / distance, hy + (hx - wx) * 10 / distance), 6, light)

    arm(1)
    if key == 'behind':
        arm(0)

    lx, ly = shoulders[0]
    rx, ry = shoulders[1]
    wx, wy = waist
    px, py = hip
    n, y = neck
    width = 53 if female else 61
    surface = [
        (n - 15, y - 7),
        (n + 19, y - 6),
        (n + 25, y + 32),
        (rx - 4, ry - 15),
        (rx + 17, ry + 13),
        (rx - 6, ry + 79),
        (wx + width, wy - 5),
        (px + 81, py - 9),
        (px + 75, py + 31),
        (px + 39, py + 49),
        (px - 38, py + 49),
        (px - 76, py + 29),
        (px - 78, py - 9),
        (wx - width, wy - 3),
        (lx + 10, ly + 68),
        (lx - 22, ly + 16),
        (lx - 12, ly - 4),
        (n - 18, y + 30),
    ]
    polygon(draw, surface, base)
    polygon(
        draw,
        [
            (n + 20, y + 8),
            (n + 25, y + 32),
            (rx - 4, ry - 15),
            (rx + 17, ry + 13),
            (rx - 6, ry + 79),
            (wx + width, wy - 5),
            (px + 81, py - 9),
            (px + 75, py + 31),
            (px + 39, py + 49),
            (px + 21, py + 12),
            (wx + 26, wy - 18),
            (wx + 31, ly + 31),
        ],
        secondary,
    )
    polygon(
        draw,
        [
            (lx - 10, ly),
            (n - 18, y + 30),
            (n + 2, y + 35),
            (rx - 4, ry - 15),
            (wx + 31, ly + 31),
            (wx - 30, ly + 60),
            (lx + 10, ly + 68),
        ],
        light,
    )
    if key != 'behind':
        arm(0)
    if cross:
        arm(1)

    # Reuse the stage head silhouette. The blank surface keeps the proportions and avoids a second identity.
    ink = Image.open(ASSETS / f'{model}-face.webp').convert('RGBA').getchannel('A')
    a = math.radians(pose['headAngle'])
    c, s = math.cos(a), math.sin(a)
    cx, cy = project(neck)
    hx, hy = head_joint
    mask = ink.transform(
        canvas.size,
        Image.Transform.AFFINE,
        (
            c / SCALE,
            s / SCALE,
            hx - (c * cx + s * cy) / SCALE,
            -s / SCALE,
            c / SCALE,
            hy - (-s * cx + c * cy) / SCALE,
        ),
        Image.Resampling.BICUBIC,
    )
    plate = Image.new('RGBA', canvas.size, light)
    plate.putalpha(mask)
    canvas.alpha_composite(plate)
    if key in ('think', 'cover'):
        # The lifted hand remains in front of the jaw in the reference geometry.
        draw = ImageDraw.Draw(canvas)
        _, _, wrist, hand = arms[1 if key == 'cover' else 0]
        limb(draw, (wrist, hand), (11 if female else 13, 12 if female else 14), light, base)
    return canvas.resize(SIZE, Image.Resampling.LANCZOS), {
        'neck': neck,
        'waist': waist,
        'hip': hip,
        'arms': arms,
        'legs': legs,
        'floor': pose['floor'],
    }


def main():
    joints = {}
    for model, poses in RIG['poseTemplates'].items():
        destination = OUTPUT / model
        destination.mkdir(parents=True, exist_ok=True)
        joints[model] = {}
        for key, pose in poses.items():
            art, coordinates = mannequin(model, key, pose)
            art.save(destination / f'{key}.png', optimize=True)
            joints[model][key] = coordinates
    (OUTPUT / 'joints.json').write_text(
        json.dumps({'canvas': SIZE, 'origin': ORIGIN, 'models': joints}, indent=2) + '\n', encoding='utf-8'
    )


if __name__ == '__main__':
    main()
