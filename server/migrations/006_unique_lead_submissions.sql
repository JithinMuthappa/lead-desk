UPDATE leads
SET submission_id = NULL
WHERE submission_id IS NULL OR TRIM(submission_id) = '';

UPDATE leads
SET submission_id = 'legacy-duplicate-' || id
WHERE id NOT IN (
  SELECT MIN(id)
  FROM leads
  WHERE submission_id IS NOT NULL
  GROUP BY submission_id
)
AND submission_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_leads_submission_id
ON leads(submission_id)
WHERE submission_id IS NOT NULL;
