-- Team badges moved from the legacy cluster images to the MakulScrum set.
UPDATE "teams"
SET "image_path" = regexp_replace("image_path", '^/images/teams/cluster([0-9])\.png$', '/images/teams/makul-\1.png')
WHERE "image_path" ~ '^/images/teams/cluster[0-9]\.png$';
--> statement-breakpoint
-- Old seed colors become the badge colors; colors an admin picked are kept.
UPDATE "teams" AS t
SET "color" = v.new_color
FROM (VALUES
  ('#e11d48', 0, '#06b6d4'), ('#ea580c', 1, '#f97316'), ('#ca8a04', 2, '#ec4899'), ('#16a34a', 3, '#22c55e'),
  ('#0d9488', 4, '#a855f7'), ('#0284c7', 5, '#3b82f6'), ('#4f46e5', 6, '#ef4444'), ('#9333ea', 7, '#eab308'),
  ('#c026d3', 8, '#7c3aed'), ('#475569', 9, '#14b8a6')
) AS v(old_color, display_order, new_color)
WHERE t."color" = v.old_color AND t."display_order" = v.display_order;
