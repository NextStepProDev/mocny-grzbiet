-- When the coach RECORDED the achievement, as opposed to achieved_at, the day it happened. The coach
-- ticks goals off days late and back-dates them, and the client's week of celebration counted from
-- that day: a goal recorded ten days late was never celebrated at all. The trophy case keeps
-- sorting by achieved_at; the celebration counts from this.
ALTER TABLE athlete_goals ADD COLUMN achievement_recorded_at TIMESTAMPTZ;

-- Nothing is deployed yet, but a row achieved before this column existed gets its own day, so the
-- constraint below holds from the start.
UPDATE athlete_goals SET achievement_recorded_at = achieved_at::timestamptz WHERE achieved_at IS NOT NULL;

ALTER TABLE athlete_goals ADD CONSTRAINT chk_athlete_goals_achievement_recorded
    CHECK ((achieved_at IS NULL) = (achievement_recorded_at IS NULL));
