-- Helps sort leads by creation date.
CREATE INDEX IF NOT EXISTS idx_leads_created_at
ON leads(created_at DESC);

-- Helps filter leads by team and owner.
CREATE INDEX IF NOT EXISTS idx_leads_team_owner_created_at
ON leads(team, owner_id, created_at DESC);

-- Helps retrieve note counts by lead.
CREATE INDEX IF NOT EXISTS idx_notes_lead_id
ON notes(lead_id);
