# Template Builder — six block manifests: owner confirmation recorded

**Status: CONFIRMED.** On 2026-12-05 the owner confirmed all six manifests
**as-is** (rich-text, category-showcase, brand-row, featured-posts, promo-banner,
faq) — no amendments, no drops. The frozen status is lifted; Step C may build
against these fields. The per-field evidence below is kept as the record of what
was confirmed.

**Purpose:** Step C (block components) cannot start until the owner confirms the
fields of the six first-party blocks whose manifests the plan does not specify.
The plan (`docs/plans/template-builder.md`, rev 11) fully specifies only `hero`
(§3.3 example) and shows example props for `product-grid` and `newsletter` (§3.1).
The other six blocks are named only in §9.4's rendering table. Everything below
separates **plan basis** from **invention**, field by field.

**Evidence key**

- **[plan]** — directly stated in the cited plan section.
- **[derived]** — follows a plan pattern (hero example values, §3.5 kind defaults,
  provider contracts in §3.4) but the choice itself is the implementer's.
- **[invented]** — no plan basis; the field, its name, or its constraint exists
  only because the implementer had to write something.

Shared conventions inherited from the confirmed blocks (hero/product-grid/newsletter):
`text` fields named `heading` cap at 200 code points **[derived from §3.3 hero]**;
optional text fields may be omitted (validator treats absent ≡ null, §3.5);
`align` is a `select` over `start|center|end` **[plan, §3.3 hero example]**.

---

## 1. `rich-text` — `contracts/blocks/rich-text.json`

| Field | Kind | Role | Required | Default | Constraints | Basis |
|---|---|---|---|---|---|---|
| `body` | `richtext` | content | yes | — | ≤ 50,000 code points (validator-enforced, §3.5 — not in manifest) | kind **[plan §3.3/§3.5]**; field name `body` **[invented]**; required **[invented]** |

Evidence: §9.4 lists RichText as a server-rendered block; §3.7 fixes the rich-text
allow-list, the sanitizer, and the editor config (`heading: { levels: [2, 3, 4] }`).
No field name, requiredness, or placeholder text is stated anywhere in the plan.

Bindings: none. **[plan]** — no provider is associated with this block in §3.4.

**Question:** confirm as-is / amend (e.g. field name, required) / drop from v1?

---

## 2. `category-showcase` — `contracts/blocks/category-showcase.json`

| Field | Kind | Role | Required | Default | Constraints | Basis |
|---|---|---|---|---|---|---|
| `heading` | `text` | content | no | — | ≤ 200 cp | name/values **[derived from hero]** |
| `align` | `select` | presentation | no | `start` | options `start, center, end` | **[plan §3.3 hero]** |
| *slot* `categories` → `catalog.categories` | binding | — | — | — | query: `featured` bool + `limit` 1–24 **[plan §3.4]** | provider association **[derived]** (a category showcase bound to the categories provider); slot name `categories` **[invented]** (only `products` is exemplified, §3.1) |

Evidence: §9.4 names CategoryShowcase (server). §3.4 defines `catalog.categories`
as a provider, but never says which block binds it. `heading` is optional here
whereas hero's is required — that difference is **[invented]**.

**Question:** confirm as-is / amend / drop from v1?

---

## 3. `brand-row` — `contracts/blocks/brand-row.json`

| Field | Kind | Role | Required | Default | Constraints | Basis |
|---|---|---|---|---|---|---|
| `heading` | `text` | content | no | — | ≤ 200 cp | **[derived from hero]** |
| `align` | `select` | presentation | no | `start` | options `start, center, end` | **[plan §3.3 hero]** |
| *slot* `brands` → `catalog.brands` | binding | — | — | — | query: `featured` bool + `limit` 1–24 **[plan §3.4]** | association **[derived]**; slot name **[invented]** |

Evidence: §9.4 names BrandRow (server). Otherwise identical reasoning to
category-showcase.

**Question:** confirm as-is / amend / drop from v1?

---

## 4. `featured-posts` — `contracts/blocks/featured-posts.json`

| Field | Kind | Role | Required | Default | Constraints | Basis |
|---|---|---|---|---|---|---|
| `heading` | `text` | content | no | — | ≤ 200 cp | **[derived from hero]** |
| `columns` | `number` | presentation | no | `3` | integer, 1–4 | kind **[derived by analogy with product-grid.columns]**; range 1–4 and default 3 **[invented]** (product-grid uses 1–6, default 4 — also invented, see note below) |
| *slot* `posts` → `content.posts` | binding | — | — | — | query: `featured`, `category_slug`, `limit` **[plan §3.4]** | association **[derived]**; slot name **[invented]** |

Evidence: §9.4 names FeaturedPosts (server). Whether the block should expose a
`columns` setting at all — vs a fixed layout — has no plan basis.

**Question:** confirm as-is / amend / drop from v1?

---

## 5. `promo-banner` — `contracts/blocks/promo-banner.json`

| Field | Kind | Role | Required | Default | Constraints | Basis |
|---|---|---|---|---|---|---|
| `heading` | `text` | content | yes | — | ≤ 200 cp | **[derived from hero]**; required **[derived from hero]** |
| `subheading` | `textarea` | content | no | — | ≤ 1000 cp | **[derived from hero]** |
| `ctaLabel` | `text` | content | no | — | ≤ 60 cp | **[derived from hero]** |
| `ctaHref` | `link` | content | no | — | ≤ 2048 cp, §3.5 link rules | **[plan §3.3 hero + §3.5]** |
| `align` | `select` | presentation | no | **`center`** | options `start, center, end` | options **[plan §3.3 hero]**; default `center` **[invented]** (hero defaults `start`) |

Evidence: §9.4 names PromoBanner (server). The field set is a hero clone minus the
image — every field choice is **[derived]** from hero, and the centered default is
the one pure invention. Whether a banner needs cta fields at all is unconfirmed.

**Question:** confirm as-is / amend / drop from v1?

---

## 6. `faq` — `contracts/blocks/faq.json`

| Field | Kind | Role | Required | Default | Constraints | Basis |
|---|---|---|---|---|---|---|
| `heading` | `text` | content | no | — | ≤ 200 cp | **[derived from hero]** |
| `items` | `array` of `object` | content | no | — | 0–50 items | kind mechanics **[plan §3.3/§3.5]**; bounds **[plan §3.5 defaults]** (minItems 0, maxItems 50) |
| `items[].question` | `text` | — | **yes** | — | ≤ 200 cp | **[invented]** (name, requiredness, length) |
| `items[].answer` | `textarea` | — | **yes** | — | ≤ 5000 cp | **[invented]** (name, requiredness); 5000 = §3.5 textarea default **[plan]** |

Evidence: §9.4 names FAQ as server-rendered "using native `<details>`" — the only
plan statement about this block. The Q&A pair structure, both field names, and their
requiredness are **[invented]**. Sub-field roles (`content`) are not carried in the
manifest (roles apply at the top level; §3.5 object semantics govern sub-fields).

**Question:** confirm as-is / amend / drop from v1?

---

## Summary

| Manifest | Plan-named block (§9.4) | Binding provider (§3.4) | Fields with plan basis [plan] | Pure invention to confirm |
|---|---|---|---|---|
| `rich-text` | ✔ | — | `richtext` kind | field name, required |
| `category-showcase` | ✔ | `catalog.categories` (derived link) | `align` options | heading optional, slot name |
| `brand-row` | ✔ | `catalog.brands` (derived link) | `align` options | heading optional, slot name |
| `featured-posts` | ✔ | `content.posts` (derived link) | — | `columns` existence/range/default, slot name |
| `promo-banner` | ✔ | — | cta/link mechanics | `align` default `center`, field set |
| `faq` | ✔ (`<details>`) | — | array bounds, textarea default | Q&A structure, names, requiredness |

Note: `product-grid.columns` (1–6, default 4) is equally invented but sits outside
this confirmation list because §3.1 exemplifies the block; flagging here for
consistency — amend it with the same decision if desired.

**Per manifest, the owner is asked:** confirm as-is / amend (state the change) /
drop from v1. The manifest files are frozen until these answers land.

**Answer recorded 2026-12-05: confirm as-is — for all six.**
