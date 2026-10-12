def block_reason(category, days_left: int) -> str | None:
    """Why a batch cannot be listed in the marketplace, or None when it can."""
    if not category.marketplace_allowed:
        return f"{category.name} products are not sold in the marketplace."
    if category.lane == "eat_today":
        if days_left > 0:
            return "Eat-today items can be listed only on the day they expire."
        return None
    if days_left < category.min_days_left:
        return (f"Only {days_left} day(s) left. {category.name} needs at least "
                f"{category.min_days_left} days left to be listed.")
    return None