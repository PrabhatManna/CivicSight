from collections import Counter, defaultdict

from app.models.issue import (
    ALLOWED_CATEGORIES,
    ALLOWED_SEVERITIES,
    ALLOWED_STATUSES,
    AreaDistributionItem,
    CategoryBreakdownItem,
    DashboardStatsResponse,
    IssueRecord,
)


def compute_dashboard_stats(issues: list[IssueRecord]) -> DashboardStatsResponse:
    """Compute live dashboard analytics strictly from persisted issue records."""
    total = len(issues)

    severity_counter: Counter[str] = Counter(i.severity for i in issues)
    status_counter: Counter[str] = Counter(i.status for i in issues)
    category_counter: Counter[str] = Counter(i.category for i in issues)

    severity_counts = {sev: int(severity_counter.get(sev, 0)) for sev in ALLOWED_SEVERITIES}
    status_counts = {st: int(status_counter.get(st, 0)) for st in ALLOWED_STATUSES}
    active_high = sum(
        1
        for i in issues
        if i.severity == "High" and i.status not in ("Resolved", "Rejected")
    )

    category_breakdown: list[CategoryBreakdownItem] = []
    for cat in ALLOWED_CATEGORIES:
        count = int(category_counter.get(cat, 0))
        pct = round((count / total) * 100.0, 1) if total > 0 else 0.0
        category_breakdown.append(
            CategoryBreakdownItem(category=cat, count=count, percentage=pct)
        )
    category_breakdown.sort(key=lambda item: (-item.count, item.category))

    area_groups: dict[str, list[IssueRecord]] = defaultdict(list)
    for issue in issues:
        label = (issue.areaName or "").strip() or "Unspecified Area"
        area_groups[label].append(issue)

    area_distribution: list[AreaDistributionItem] = []
    for area_name, group in area_groups.items():
        high_count = sum(1 for item in group if item.severity == "High")
        avg_lat = sum(item.latitude for item in group) / len(group)
        avg_lng = sum(item.longitude for item in group) / len(group)
        area_distribution.append(
            AreaDistributionItem(
                areaName=area_name,
                count=len(group),
                highSeverityCount=high_count,
                latitude=round(avg_lat, 6),
                longitude=round(avg_lng, 6),
            )
        )
    area_distribution.sort(key=lambda item: (-item.count, -item.highSeverityCount, item.areaName))

    return DashboardStatsResponse(
        totalIssues=total,
        activeHighSeverity=active_high,
        severityCounts=severity_counts,
        statusCounts=status_counts,
        categoryBreakdown=category_breakdown,
        areaDistribution=area_distribution,
    )
