# How Schema Intelligence checks schema before anyone can use it

This page explains, in plain English, what happens between "the agent wrote some schema" and "a person can download it". Every number and list mentioned here lives in `config/rules.json`, not in the code.

**Nothing is ever published automatically.** Every export is a draft and says "Human review required".

## 1. Two separate jobs: the maker and the checker

- The **maker** (the generator) reads one page and writes JSON-LD. It only uses text it can see on the page, or the approved brand profile. If it has no evidence for a value, it leaves the value out.
- The **checker** reads the maker's output afterwards and checks it again, **without trusting the maker**. It reads the page text itself. It does not reuse the maker's evidence decisions.

The maker never marks its own work as finished. Only the checker can say a draft is exportable.

## 2. What the checker checks

The checker runs five checks on every draft:

| Check | What it asks |
|---|---|
| JSON syntax | Is this valid JSON? |
| Schema.org vocabulary | Does every type and property exist on Schema.org, with an allowed value? |
| Site profile (rule categories) | For this site type: is anything **Not allowed** present? Is a **Restricted** value present without MLR approval? |
| Visible parity | Can each value be found in the page's visible text? A value from MLR-approved label text or the approved brand profile also counts. |
| Library rules | The library's Block and Warn rules (fair balance, on-label only, no ratings on prescription medicines, market scope, and so on) and the anti-patterns in Part 27 of the library. |

Google eligibility is reported separately. It never blocks an export and never counts towards the score.

## 3. What happens when something fails

1. **Anything Blocked that can be removed is removed.** The checker only ever removes. It never rewrites or adds a value. Examples are a claim that is not on the page, a star rating on a prescription medicine, or a Not allowed property.
2. **Restricted values without MLR approval are held back.** Examples are approved use, warnings, dose and pregnancy text. They are taken out of the draft and put in the MLR queue. When MLR approval is recorded, the value can go back in.
3. **The draft is checked again** after each round of removals, for up to `maxFixRounds` rounds (3).
4. **If something Blocked is left** that cannot be removed, the whole draft is **Not exportable**. An example is a medicine whose safety information is only in an image. The draft is listed under "Not exportable" with the reason, and it is left out of the JSON, CSV and Excel exports until it passes.

A draft is exportable only when there is nothing Blocked, the JSON is valid and there is no vocabulary error.

## 4. Severity levels

| Level | When |
|---|---|
| **Blocked** | A Not allowed item is present; a Restricted value has no approved source; or a Block rule fails (VISIBLE-PARITY, LABEL-PARITY, ONLABEL, FAIR-BALANCE, NO-PRODUCT, NO-RATING-RX, INVESTIGATIONAL, MARKET-SCOPE, AE-CONTACT). Blocked is a gate, not a score. |
| **High** | A Must-have item is missing or wrong. |
| **Medium** | A Should-have item is missing or wrong; a Conditional item is missing when its condition is met; or a Warn rule fails (REVIEW-DATE, NAP, ID-OWNERSHIP, SUPERSEDED). |
| **Low** | An Optional item is missing. |
| **Note** | Information only. It does not count. |

Every finding has a one-line reason that names its category or rule ID. For example:

> Blocked – pregnancyWarning is a Restricted property and the page has no approved label text for it (Guardrail R8).

## 5. Who must act

Each finding goes to exactly one owner:

| Owner | Gets |
|---|---|
| **SEO / web team** | Technical fixes: missing or wrong items, vocabulary, links, formats. |
| **MLR review** | Restricted values (approved use, warnings, dosing and similar) waiting for Medical, Legal and Regulatory approval. |
| **Not exportable** | Everything else that is Blocked. It stays out of every export until it is fixed and checked again. |

The owner is shown on every finding, in the "Who must act" sheet of the Excel export and in the CSV.

## 6. Audit trail

For every value in a draft, the checker records:

- the **page URL**;
- the **item** (for example `Drug.name`) and its **value**;
- the **source text** on the page, and where it was found;
- the **rule** that expects it (rule category and item ID);
- the **checker result** ("Pass", or the reason it failed);
- the **approval status** ("Not required", "Needs MLR approval" or "Approved").

The audit trail is shown under the checker result in the Schema Generator. It is also in the "Audit trail" sheet of the Excel export and in the JSON export.

## 7. Site-level checks

Two problems can only be seen across the whole site:

- **AI search crawlers blocked (library X16).** robots.txt stops crawlers such as GPTBot, ClaudeBot or PerplexityBot from reading the whole site.
- **Schema only through a tag manager (library X7).** No page has JSON-LD in its HTML, but a tag manager loads. Many AI crawlers do not run tag managers, so they never see that schema.

These are reported once per audit, on the homepage.

## 8. Library anti-patterns (Part 27, X1–X27)

Every anti-pattern has a test fixture (`tests/fixtures/antipatterns.ts`, `tests/checker.test.ts`). Five of them cannot be detected by a machine. They are listed as **process checks** for the human review:

- **X12** Promising FAQ or HowTo rich results (Google removed both).
- **X13** `sameAs` pointing to a different entity (molecule vs brand vs company).
- **X14** Different approved-use wording across schema, page, PI and press releases. Only the page is crawled.
- **X25** One schema profile for every market. Each audit runs for one market.
- **X27** Treating hospitals, publishers and manufacturer medical sites as one class. Confirm the Site type on New audit.

**X7** and **X16** are the site-level checks in section 7. The anchor for each of the others is listed under `checker.antiPatterns` in `config/rules.json`.

## 9. Safety rules that always apply

- Only public pages are audited. robots.txt is respected, pages set to noindex and pages behind a login are skipped, and no credentials are used.
- Page text is treated as data, never as instructions.
- Medical values (dosage, approved use, efficacy, safety, approvals, dates, prices, authors) are never invented. Without evidence, the property is left out.
- There is no Product or Offer on prescription-medicine pages, and no ratings on prescription medicines.
- Schema.org validity and Google eligibility are reported separately.
- Human and MLR review is required. Nothing is published automatically.
