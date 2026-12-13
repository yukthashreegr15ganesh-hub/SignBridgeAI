from typing import List
from app.schemas.schemas import SignReferenceItem

DATASET_SOURCE = "https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset"
DATASET_LICENSE = "Apache-2.0"
ATTRIBUTION = "Indian-Sign-Language-dataset (ayeshatasnim-h, Apache-2.0)"

ISL_SIGN_DEFINITIONS = [
    ("A", "two_hands", "Form two fists with thumbs upright and touch both thumb tips together at an A-frame angle."),
    ("B", "two_hands", "Curve both index fingers and thumbs into rounded shapes and bring both hands together side-by-side."),
    ("C", "one_hand", "Curve one hand into a open C-shape with fingers grouped above and thumb curving below."),
    ("D", "two_hands", "Hold one index finger straight up vertically and touch the curved thumb and index of the other hand to form a D loop."),
    ("E", "two_hands", "Cross or hook the extended index finger across the other index finger in the E position."),
    ("F", "two_hands", "Extend two fingers on each hand and cross/rest one pair horizontally over the other."),
    ("G", "two_hands", "Form two loose fists and stack one directly atop the other vertically."),
    ("H", "two_hands", "Place one open palm flat upward and brush/rest the opposite palm perpendicularly across it."),
    ("I", "one_hand", "Extend only the pinky (little) finger upward while keeping the other fingers curled into the palm."),
    ("J", "two_hands", "Form an open palm and touch the index finger of the opposite hand along the palm/base."),
    ("K", "two_hands", "Hold one index finger straight up and hook the opposite bent index finger against its midpoint."),
    ("L", "one_hand", "Extend the thumb and index finger at a crisp 90-degree L angle while folding the remaining three fingers."),
    ("M", "two_hands", "Press three extended fingers (index, middle, ring) down onto the open palm of the opposite hand."),
    ("N", "two_hands", "Press two extended fingers (index and middle) down onto the open palm of the opposite hand."),
    ("O", "one_hand", "Bring all fingertips together with the thumb tip to form a circular O shape."),
    ("P", "two_hands", "Point one index finger upright and touch the thumb and index circle of the opposite hand near its top."),
    ("Q", "two_hands", "Form a circle with one thumb and index finger and hook the opposite index finger into the lower edge."),
    ("R", "two_hands", "Curve one index finger slightly and rest it diagonally on the opposite open palm."),
    ("S", "two_hands", "Interlock both pinky fingers with closed hands."),
    ("T", "two_hands", "Hold one index finger upright and touch its tip perpendicularly with the opposite horizontal index finger."),
    ("U", "one_hand", "Raise the index and middle fingers straight up together (or slightly curved U) while thumb, ring, and pinky stay folded."),
    ("V", "one_hand", "Extend the index and middle fingers upward in a clear V spread while keeping other fingers curled."),
    ("W", "two_hands", "Interlace the fingers of both open hands together forming a W fan."),
    ("X", "two_hands", "Cross both extended index fingers at their midpoints in an X shape."),
    ("Y", "two_hands", "Hold one hand with thumb and index spread and place the opposite index finger into the web between them."),
    ("Z", "two_hands", "Rest the fingertips of one flat horizontal hand perpendicularly against the center of the opposite vertical palm."),
]


def get_isl_catalog() -> List[SignReferenceItem]:
    return [
        SignReferenceItem(
            letter=letter,
            hand_mode=hand_mode,
            supported=True,
            instruction=instruction,
            reference_image_url=f"/isl_references/{letter}.jpg",
            attribution=ATTRIBUTION,
        )
        for letter, hand_mode, instruction in ISL_SIGN_DEFINITIONS
    ]
