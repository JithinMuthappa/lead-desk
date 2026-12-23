# Incident Report

## Bug 3 - Slow Leads List

**Problem:** The leads listing endpoint performed additional owner and note-count queries for every lead.

**Root Cause:** An N+1 database query pattern executed one query for leads plus up to two queries per lead.

**Resolution:** Replaced the individual lookups with one SQL query using `LEFT JOIN` for owners and notes, plus `COUNT(notes.id)`. Added indexes for lead sorting, team/owner filtering, and note lookup.

**Verification:** Added a regression test that verifies owner and note metadata and bounds database `prepare` calls to two: one for the current user lookup and one for the combined leads query.

**Status:** Fixed and tested.
