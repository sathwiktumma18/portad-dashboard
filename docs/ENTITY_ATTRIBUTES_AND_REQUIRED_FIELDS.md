# Entity Attributes and Required Fields

**Issue:** `IndianjobsTech/portad-dashboard#118`  
**Parent Issue:** [`#115`](https://github.com/IndianjobsTech/portad-dashboard/issues/115) — *Sprint 9 - Phase 3 – Task 1: Define the Minimum Neutral Entity Model*  
**Baseline Document:** `docs/MINIMUM_NEUTRAL_ENTITY_MODEL.md` (Dashboard PR `#132`, Issue `#117`)  
**Verified Core Commit:** `IndianjobsTech/PortaD` `main` @ `89db8a6` (`base.py`, `entities.py`, `enums.py`, `structural.py`)  
**Status:** Ready for Core Maintainer Review

---

## 1. Scope

This document defines the complete, provider-neutral attribute contract for **all 19 entity types** currently implemented in PortaD Core (Spec v0.1 §5.2):

- **8 initial Notion-to-Huly prototype entities** (aligned with PR `#132`): `workspace`, `page`, `database`, `database_record`, `attachment`, `relation`, `user`, and `tag`.
- **11 broader Core neutral entities** (part of the full Core model, **not** required for the initial Notion-to-Huly prototype): `team`, `folder`, `project`, `collection`, `document`, `task`, `comment`, `custom_field`, `activity`, `permission`, and `external_reference`.

> **Important:** Documenting all 19 entities keeps Core contracts consistent and avoids conflicting definitions. It does **not** imply that all 19 entities are required for the initial prototype.

---

## 2. Common Base Fields (`PortaDEntity`)

Every entity in a PortaD package inherits these fields from `src/portad/model/base.py`. Model configuration sets `populate_by_name=True`.

| Field | Type | Req / Opt | Default | Validation / Constraints | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `str` | **Required** | — | Must match `<entity_type>_<26-char Crockford Base32 ULID>` (`is_valid_id()`). Unique per package (`DUPLICATE_ID`). | Generated or deterministic (`deterministic_id()`). |
| `type` | `Literal["..."]` | **Required** | Per subclass | Closed discriminator from `EntityType` (19 values). | Determines which schema parses the record. |
| `title` | `str` | Optional | `""` | String | Defaults to empty string if omitted. |
| `created_at` | `RFC3339UTC` | **Required** | — | Valid datetime; naive datetimes treated as UTC (`_ensure_utc`). Writers emit `Z`. | Must be `<= updated_at`. |
| `updated_at` | `RFC3339UTC` | **Required** | — | Valid datetime; naive datetimes treated as UTC (`_ensure_utc`). Must satisfy `updated_at >= created_at`. | Enforced in `_check_id_and_timestamps()`. |
| `source` | `SourceRef` | **Required** | — | Validated nested `SourceRef` object. | Traceability anchor back to source provider. |
| `parent_id` | `str \| None` | Optional* | `None` | If set, cannot equal `self.id` (`SELF_REFERENCE`); must resolve to an entity in the package. | *Required for `comment` and `attachment`; MUST be `null` for `workspace`. |
| `metadata` | `dict[str, Any]` | Optional | `{}` | Dictionary | Preserves provider-specific metadata without polluting neutral fields. |
| `custom_fields` | `list[dict[str, Any]]` | Optional | `[]` | List of dicts | Used for entity custom property values (e.g., `DatabaseRecord` properties). |

---

## 3. Source Provenance (`SourceRef`) & Embedded Models

### 3.1 `SourceRef` (`src/portad/model/base.py`)

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `provider` | `str` | **Required** | — | Lowercase slug matching `^[a-z0-9]+(?:-[a-z0-9]+)*$` (e.g., `"notion"`, `"huly"`). |
| `source_id` | `str` | **Required** | — | `min_length=1`; must contain non-whitespace characters (`_non_empty_source_id`). |
| `adapter` | `str \| None` | Optional | `None` | If present, must match `name@semver` (`^[a-z0-9_-]+@\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$`, e.g., `"notion@0.1.0"`). |
| `exported_at` | `RFC3339UTC \| None` | Optional | `None` | Naive datetimes normalized to UTC (`_ensure_utc`). |

> **Provider mapping note:** The Notion exporter intentionally avoids setting a dynamic `exported_at=now` on every entity so repeat exports stay diff-stable.

### 3.2 `UnsupportedCustomField` (`src/portad/model/entities.py`)

Embedded inside `Database.schema` (not a top-level `EntityType`). Preserves source properties that have no neutral mapping without silently discarding them.

| Field | Type | Req / Opt | Default | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `type` | `Literal["unsupported_custom_field"]` | Optional | `"unsupported_custom_field"` | Discriminator inside `Database.schema`. |
| `name` | `str` | **Required** | — | Original property name. |
| `source_provider` | `str` | **Required** | — | Source provider identifier (e.g., `"notion"`). |
| `source_type` | `str \| None` | Optional | `None` | Original provider property type string. |
| `source_definition` | `dict[str, Any]` | **Required** | — | Raw provider property definition preserved verbatim. |

### 3.3 `PortableContent`

Optional rich-text/plain content container embedded on `Page`, `Document`, and `DatabaseRecord`. Supports `"portad-richtext"` (ordered list of typed blocks, where `image` blocks carry `attachment_id`) and `"plain"` formats. Blocks are **not** top-level entities.

---

## 4. Closed Enums & Vocabularies (`src/portad/model/enums.py`)

| Enum | Allowed Values |
| :--- | :--- |
| `EntityType` | `workspace`, `user`, `team`, `folder`, `project`, `collection`, `page`, `document`, `database`, `database_record`, `task`, `comment`, `attachment`, `tag`, `relation`, `custom_field`, `activity`, `permission`, `external_reference` |
| `CompatibilityClass` | `preserved`, `transformed`, `unsupported`, `failed` |
| `DownloadStatus` | `present`, `missing`, `skipped`, `failed` |
| `AttachmentAcquisitionStatus` | `PENDING`, `IN_PROGRESS`, `ACQUIRED`, `FAILED`, `UNAVAILABLE` |
| `RelationType` | `belongs_to`, `contains`, `parent_of`, `member_of`, `assigned_to`, `comments_on`, `attached_to`, `references`, `tags`, `mentions`, **or** any `custom:<non-empty>` extension |
| `AdapterDirection` | `source`, `target` |

---

## 5. Initial Prototype Entities (8 Entities)

These 8 entities form the initial Notion-to-Huly prototype scope proposed in PR `#132`. All inherit the common fields from Section 2.

### 5.1 `workspace` (`Workspace`)
- **Prototype Role:** Supporting (root container)
- **Additional Fields:** None (inherits `PortaDEntity`).
- **Validation / Constraints:**
  - `parent_id` **MUST** be `None` / `null` (enforced by `_root()` validator; Spec §5.3).
- **Relationships:** Root entity; referenced via `parent_id` by top-level children.
- **Mapping Considerations:** Represents exported workspace context. Global cross-workspace identity scoping (`sourceScopeId`) is not yet a Core field.

### 5.2 `user` (`User`)
- **Prototype Role:** Supporting (identity reference)
- **Additional Fields:**

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `email` | `str \| None` | Optional | `None` | String or null (SHOULD be present unless redacted by source). |

- **Relationships:** Referenced by `Team.member_ids`, `Task.assignee_ids`, and `Activity.actor_id`.
- **Mapping Considerations:** Huly unified format does not create user accounts automatically; users are carried as name references.

### 5.3 `page` (`Page`)
- **Prototype Role:** Essential
- **Additional Fields:**

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `content` | `PortableContent \| None` | Optional | `None` | Ordered portable content (`portad-richtext` or `plain`). |

- **Relationships:** May reference parent `Workspace`/`Page` via `parent_id`; embedded `image` blocks reference `Attachment` via `attachment_id`.
- **Mapping Considerations:** Maps to documents/pages in target providers (e.g., Huly documents).

### 5.4 `database` (`Database`)
- **Prototype Role:** Essential
- **Additional Fields:**

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `schema_` *(alias: `"schema"`)* | `list[CustomField \| UnsupportedCustomField]` | **Required** | — | Serialized as `"schema"`. Present even when empty (`[]`). |

- **Relationships:** Optional `parent_id` (e.g., `Page` or `Workspace`); referenced by `DatabaseRecord.database_id`.
- **Mapping Considerations:** Unsupported source property types (e.g., Notion rollups/formulas without direct target mapping) MUST be preserved as `UnsupportedCustomField` entries rather than silently dropped.

### 5.5 `database_record` (`DatabaseRecord`)
- **Prototype Role:** Essential
- **Additional Fields:**

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `database_id` | `str` | **Required** | — | Resolved in Level-2 referential validation (`check_references()`). |
| `content` | `PortableContent \| None` | Optional | `None` | Supports Notion record pages carrying body blocks. |

- **Relationships:** Belongs to owning `Database` via `database_id`; property values stored in inherited `custom_fields`.
- **Mapping Considerations:** Notion database records carry both structured properties (`custom_fields`) and rich-text body blocks (`content`).

### 5.6 `attachment` (`Attachment`)
- **Prototype Role:** Essential
- **Additional Fields (includes Issue `#122` / PR `#50` backward-compatible fields):**

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `parent_id` | `str` | **Required** | — | Owning entity ID (Spec §9); overrides optional `PortaDEntity.parent_id`. |
| `filename` | `str` | **Required** | — | Non-empty after strip. Aliased/mirrored with `file_name` if supplied. |
| `file_name` | `str \| None` | Optional | mirrored | If both `filename` and `file_name` are present, they **must match**. |
| `mime_type` | `str \| None` | Optional | `None` | Aliased/mirrored with `media_type`. |
| `media_type` | `str \| None` | Optional | mirrored | If both present, they **must match**. |
| `size` | `int \| None` | Optional | `None` | `ge=0`. Aliased/mirrored with `file_size`. |
| `file_size` | `int \| None` | Optional | mirrored | If both present, they **must match**. |
| `sha256` | `str \| None` | Optional | `None` | Normalized lowercase; must be exactly **64 hex chars**. Aliased/mirrored with `checksum`. |
| `checksum` | `str \| None` | Optional | mirrored | If both present, they **must match**. |
| `source_reference` | `str \| None` | Conditional | `None` | Non-empty if set. **Required** when `acquisition_status` is set. |
| `original_url` | `str \| None` | Optional | `None` | Original provider download URL where available. |
| `storage_reference` | `str \| None` | Conditional | `None` | Non-empty if set. **Required** when `acquisition_status == ACQUIRED`. |
| `acquired_at` | `RFC3339UTC \| None` | Conditional | `None` | Naive normalized to UTC. **Only valid** when `acquisition_status == ACQUIRED`. |
| `acquisition_status` | `AttachmentAcquisitionStatus \| None` | Optional* | `None` | *Optional for legacy packages; newly adapted records use one of 5 values (`PENDING`, `IN_PROGRESS`, `ACQUIRED`, `FAILED`, `UNAVAILABLE`). |
| `download_status` | `DownloadStatus` | Optional | `PRESENT` | Auto-derived from `acquisition_status` if omitted (`PENDING`/`IN_PROGRESS`/`UNAVAILABLE` → `missing`, `ACQUIRED` → `present`, `FAILED` → `failed`). |

- **Cross-field compatibility rules (`_check_attachment_metadata`):**
  - `source.source_id` must be non-empty.
  - `acquisition_status` and `download_status` must not contradict each other:
    - `PENDING` → `{missing}`
    - `IN_PROGRESS` → `{missing}`
    - `ACQUIRED` → `{present}`
    - `FAILED` → `{failed}`
    - `UNAVAILABLE` → `{missing, skipped}`
- **Relationships:** Single owning entity via `parent_id`; may be referenced by multiple `portad-richtext` `image` blocks via `attachment_id`.

### 5.7 `relation` (`Relation`)
- **Prototype Role:** Essential
- **Additional Fields:**

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `from_` *(alias: `"from"`)* | `str` | **Required** | — | Serialized as `"from"`. Non-empty (`_non_empty_endpoints`); resolved in `check_references()`. |
| `to` | `str` | **Required** | — | Non-empty (`_non_empty_endpoints`); resolved in `check_references()`. |
| `relation_type` | `str` | **Required** | — | Must be in `RelationType` core vocabulary **or** match `custom:<non-empty>`. |

- **Relationships:** Represents explicit directed edges (`from` → `to`).
- **Mapping Considerations:** Providers that do not support specific relation types (e.g., Huly cross-links or label relations) emit warnings and mark outcomes `unsupported` or `transformed`.

### 5.8 `tag` (`Tag`)
- **Prototype Role:** Supporting
- **Additional Fields:**

| Field | Type | Req / Opt | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `color` | `str \| None` | Optional | `None` | Optional color string. |

- **Relationships:** Typically linked to entities via `Relation` (`relation_type="tags"`).
- **Mapping Considerations:** Huly unified format has no native labels; tag relations emit compatibility warnings.

---

## 6. Broader Core Neutral Entities (11 Entities — Not Required for Initial Prototype)

All inherit the common fields from Section 2.

| Entity (`type`) | Additional Fields | Type | Req / Opt | Default | Validation / Reference Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`team`** (`Team`) | `member_ids` | `list[str]` | Optional | `[]` | Each ID resolved in `check_references()` (`member_ids[]`). |
| **`folder`** (`Folder`) | *(none)* | — | — | — | Hierarchical grouping via `parent_id`. |
| **`project`** (`Project`) | *(none)* | — | — | — | Container entity; grouped via `parent_id`. |
| **`collection`** (`Collection`) | *(none)* | — | — | — | Broader container (Notion exporter uses `Database` instead). |
| **`document`** (`Document`) | `content` | `PortableContent \| None` | Optional | `None` | Same portable content container as `Page`. |
| **`task`** (`Task`) | `status`<br>`assignee_ids`<br>`due_at` | `str \| None`<br>`list[str]`<br>`RFC3339UTC \| None` | Optional<br>Optional<br>Optional | `None`<br>`[]`<br>`None` | Each ID in `assignee_ids` resolved in `check_references()` (`assignee_ids[]`). Naive `due_at` normalized to UTC (`_naive_due`). |
| **`comment`** (`Comment`) | `parent_id`<br>`thread_id` | `str`<br>`str \| None` | **Required**<br>Optional | —<br>`None` | `parent_id` MUST point to commented-on object (Spec §5.3). If `thread_id` is set, resolved in `check_references()`. |
| **`custom_field`** (`CustomField`) | `name`<br>`field_type`<br>`options` | `str`<br>`Literal[...]` (11 values)<br>`list[str]` | **Required**<br>**Required**<br>Optional | —<br>—<br>`[]` | `field_type` ∈ `{text, number, select, multi_select, checkbox, date, url, email, person, relation, formula}`. Used both as standalone entity and inside `Database.schema`. |
| **`activity`** (`Activity`) | `actor_id`<br>`target_id`<br>`action` | `str`<br>`str`<br>`str` | **Required**<br>**Required**<br>**Required** | —<br>—<br>— | `actor_id` (`activity.actor_id`) and `target_id` (`activity.target_id`) both resolved in `check_references()`. |
| **`permission`** (`Permission`) | `subject`<br>`object`<br>`role`<br>`access` | `str`<br>`str`<br>`str`<br>`str` | **Required**<br>**Required**<br>**Required**<br>**Required** | —<br>—<br>—<br>— | Provider ACL representation. Not yet emitted by Notion exporter; `subject`/`object` not yet checked in `check_references()`. |
| **`external_reference`** (`ExternalReference`) | `url` | `str` | **Required** | — | External link reference entity. |

---

## 7. Reference & Structural Validation Matrix

### 7.1 Currently Implemented in Core (`src/portad/validation/structural.py`)

| Check Level | Rule / Field Checked | Error Code | Scope |
| :--- | :--- | :--- | :--- |
| Level 1 (Structural) | Manifest schema & zero/negative count rejection | `INVALID_MANIFEST` | Package |
| Level 1 (Structural) | Entity counts match `manifest.objects` | `COUNT_MISMATCH`, `UNDECLARED_TYPE` | Package |
| Level 1 (Structural) | Unique entity `id` across package | `DUPLICATE_ID` | All 19 entities |
| Level 2 (Referential) | Self-referential `parent_id == self.id` | `SELF_REFERENCE` | All 19 entities |
| Level 2 (Referential) | `parent_id` resolves in package | `UNRESOLVED_REFERENCE` | All 19 entities |
| Level 2 (Referential) | `relation.from` & `relation.to` resolve | `UNRESOLVED_REFERENCE` | Prototype (`relation`) |
| Level 2 (Referential) | `database_record.database_id` resolves | `UNRESOLVED_REFERENCE` | Prototype (`database_record`) |
| Level 2 (Referential) | `portad-richtext` `image.attachment_id` resolves | `UNRESOLVED_REFERENCE` | Prototype (`page`, `database_record`) |
| Level 2 (Referential) | `team.member_ids[]` resolve | `UNRESOLVED_REFERENCE` | Broader Core (`team`) |
| Level 2 (Referential) | `task.assignee_ids[]` resolve | `UNRESOLVED_REFERENCE` | Broader Core (`task`) |
| Level 2 (Referential) | `comment.thread_id` resolves (when non-null) | `UNRESOLVED_REFERENCE` | Broader Core (`comment`) |
| Level 2 (Referential) | `activity.actor_id` & `activity.target_id` resolve | `UNRESOLVED_REFERENCE` | Broader Core (`activity`) |
| Level 3 (Integrity) | Checksums file & SHA-256 verification | `MISSING_CHECKSUMS`, `INVALID_CHECKSUMS`, `INTEGRITY`, `UNCOVERED_FILE` | Package |

### 7.2 Proposed Future Validation Improvements (Not Yet Implemented)

- **Multi-hop `parent_id` cycle detection:** Current check catches direct self-references (`A → A`), not multi-step cycles (`A → B → A`).
- **Type-specific reference checks:** Verify target entity *types* (e.g., `database_record.database_id` points specifically to a `database`, `image.attachment_id` points to an `attachment`, `activity.actor_id` points to a `user`/`team`).
- **`Permission.subject` and `Permission.object` resolution:** Not yet checked by `check_references()`.
- **Workspace identity scoping (`sourceScopeId`):** Needed when merging or comparing exports across multiple workspaces.
- **URL format validation:** `ExternalReference.url` and `Attachment.original_url` are currently plain strings without scheme enforcement at the model layer.
- **Structured `comment.thread_id` semantics:** Clarify whether `thread_id` always points to a root `comment` entity or a separate thread identifier.

---

## 8. Related Files & Verification

- `src/portad/model/base.py` — `SourceRef`, `PortaDEntity`, `_ensure_utc`
- `src/portad/model/entities.py` — All 19 entity classes, `UnsupportedCustomField`, `AnyEntity`, `parse_entity`
- `src/portad/model/enums.py` — Closed enums & `is_valid_relation_type`
- `src/portad/validation/structural.py` — Level 1–3 validation (`check_counts`, `check_duplicates`, `check_references`, `validate_package`)
- `fixtures/neutral/minimum-entity-model/entities.json` — Synthetic golden fixture covering all 19 entity types
- `tests/unit/test_entities.py`, `tests/unit/test_validation.py`, `tests/unit/test_neutral_fixtures.py` — Automated verification tests
