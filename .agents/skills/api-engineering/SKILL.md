---
name: api-engineering
description: Use to design, build, or verify a LearningTo API, persistence, migration, exercise verification, or scheduling change in apps/api.
---

# API engineering

## At a glance

- Use explicit learner scope, existing request contracts, and deterministic evidence rules.
- Make state changes atomic and safe to replay. Verify migrations against an existing schema.
- Test the integration and a plausible failure with disposable data.

## Workflow

1. Read the [API guide](../../../apps/api/README.md), the owning product spec, and the affected handlers, services, models and tests. Identify who owns each invariant and which clients and persisted versions must keep working.
2. Use existing validation and learner-scoping patterns. Check idempotency, replay, concurrent updates, errors, response shape and external-provider fallback where relevant. Preserve verified grading and recall rules. Flag any intended change to what earns learning evidence.
3. For a schema change, use an additive migration where practical. Check upgrade from the prior schema with representative data, downgrade when supported, and defaults for existing rows. Document deployment order and distinguish local SQLite checks from tested PostgreSQL behavior. Apply a migration to production only after its pull request has merged and the founder has said yes; never before the merge.
4. Run focused API tests and lint. Use an isolated database. Cover the normal request plus a relevant retry, compatibility issue, or failure. Share contract changes before the frontend integrates, and report exact inputs, checks and remaining limits to the lead.
