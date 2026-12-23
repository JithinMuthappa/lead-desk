# Incident Report

## Bug 6 - Duplicate Enquiry Submissions

**Problem:** Multiple submissions of the same enquiry could create duplicate leads and acknowledgement emails.

**Root Cause:** The backend did not enforce uniqueness of submission IDs, and the frontend allowed repeated submissions while a request was processing.

**Resolution:** Added database-level unique indexing, backend idempotency checks and frontend submission locking. Historical duplicate records are preserved and assigned distinct internal submission IDs.

**Verification:** Added regression tests for repeated submissions, concurrent submissions, distinct submission IDs and migration safety.

**Status:** Fixed and verified.

## Bug 5 - Empty Notes After Migration

**Problem:** Existing notes were not displayed after the notes content migration.

**Root Cause:** Migration 003 used an incorrect NULL condition when copying existing note data from the `body` column to the new `content` column. The seed script also inserted notes without populating the new column.

**Resolution:** Added migration 005 to backfill missing content from the existing `body` column without overwriting populated content. Updated the seed script to populate both columns for newly generated notes.

**Verification:** Added a regression test covering legacy note backfill, preservation of existing content, and migration idempotency.

**Status:** Fixed and tested.

## Bug 3 - Slow Leads List

**Problem:** The leads listing endpoint performed additional owner and note-count queries for every lead.

**Root Cause:** An N+1 database query pattern executed one query for leads plus up to two queries per lead.

**Resolution:** Replaced the individual lookups with one SQL query using `LEFT JOIN` for owners and notes, plus `COUNT(notes.id)`. Added indexes for lead sorting, team/owner filtering, and note lookup.

**Verification:** Added a regression test that verifies owner and note metadata and bounds database `prepare` calls to two: one for the current user lookup and one for the combined leads query.

**Status:** Fixed and tested.

## Bug 4 - Cross-Team Lead Visibility

**Problem:** Managers could access leads belonging to other teams. Individual lead details and note creation endpoints also lacked consistent authorization checks.

**Root Cause:** The `leadScope()` function returned unrestricted access for managers. Individual lead and note routes queried records using only the lead ID without checking the user's permissions.

**Resolution:** Updated role-based access rules so admins retain global access, managers are restricted to their own team, and members can access only assigned or unassigned leads in their team. Applied the same authorization scope to individual lead retrieval and note creation.

**Verification:** Added a regression test covering admin, manager, and member access, cross-team detail access, member ownership restrictions, and unauthorized note creation.

**Status:** Fixed and tested.
