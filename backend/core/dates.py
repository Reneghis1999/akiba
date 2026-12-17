"""Date helpers. Business days are counted in Africa/Lome (settings.TIME_ZONE)."""

from datetime import date, datetime, time, timedelta

from django.utils import timezone


def local_today() -> date:
    return timezone.localdate()


def day_bounds(day: date) -> tuple[datetime, datetime]:
    """[start, end) of a local calendar day as aware datetimes."""
    tz = timezone.get_current_timezone()
    start = timezone.make_aware(datetime.combine(day, time.min), tz)
    return start, start + timedelta(days=1)
