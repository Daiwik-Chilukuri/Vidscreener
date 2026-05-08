"""Default grading rubric for video evaluation."""

from typing import List, Dict, Any


def get_default_rubrics() -> List[Dict[str, Any]]:
    """
    Returns the default grading rubrics used when a project has no custom rubrics.
    Each rubric has: id, title, description, weight (0-100), scoreRange.
    """
    return [
        {
            "id": 1,
            "title": "Technical Depth",
            "description": "Evaluates the depth of technical understanding demonstrated in the video. "
                           "Looks for specific technical details, problem-solving approach, and accuracy.",
            "weight": 25,
            "scoreRange": {"min": 1, "max": 10},
        },
        {
            "id": 2,
            "title": "Communication Clarity",
            "description": "How clearly the submitter communicates their ideas, thought process, and "
                           "outcomes. Includes clarity of speech, structure, and logical flow.",
            "weight": 25,
            "scoreRange": {"min": 1, "max": 10},
        },
        {
            "id": 3,
            "title": "Innovation & Creativity",
            "description": "Degree of novelty, creativity, and innovative thinking demonstrated. "
                           "Looks for unique approaches, novel solutions, or creative problem-solving.",
            "weight": 20,
            "scoreRange": {"min": 1, "max": 10},
        },
        {
            "id": 4,
            "title": "Product & Market Understanding",
            "description": "Understanding of the target market, user needs, competitive landscape, "
                           "and business model viability as presented.",
            "weight": 20,
            "scoreRange": {"min": 1, "max": 10},
        },
        {
            "id": 5,
            "title": "Presentation Quality",
            "description": "Overall production quality: audio clarity, visual aids, confidence, "
                           "engagement, and professionalism of the delivery.",
            "weight": 10,
            "scoreRange": {"min": 1, "max": 10},
        },
    ]


def get_rubric_weight_map(rubrics: List[Dict[str, Any]]) -> Dict[int, float]:
    """Build a rubricId -> normalized weight map (weights sum to 1.0)."""
    total = sum(r.get("weight", 0) for r in rubrics)
    if total == 0:
        return {r["id"]: 0.0 for r in rubrics}
    return {r["id"]: r.get("weight", 0) / total for r in rubrics}