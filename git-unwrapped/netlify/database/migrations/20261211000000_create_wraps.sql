-- One row per GitHub user per year. Serves as the cache AND the leaderboard.
CREATE TABLE wraps (
  login               TEXT        NOT NULL,
  year                INT         NOT NULL,
  name                TEXT,
  avatar_url          TEXT,
  total_contributions INT         NOT NULL DEFAULT 0,
  longest_streak      INT         NOT NULL DEFAULT 0,
  top_language        TEXT,
  personality         TEXT,
  stats               JSONB       NOT NULL,
  copy                JSONB,
  ai_generated_at     TIMESTAMPTZ,
  views               INT         NOT NULL DEFAULT 1,
  hidden              BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (login, year)
);

CREATE INDEX wraps_total_idx   ON wraps (year, total_contributions DESC);
CREATE INDEX wraps_streak_idx  ON wraps (year, longest_streak DESC);
CREATE INDEX wraps_created_idx ON wraps (created_at DESC);
CREATE INDEX wraps_ai_idx      ON wraps (ai_generated_at);
