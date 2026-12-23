# Privacy notice: Neo4j text (REQ-COMP-001, F-05)

**Status:** draft, to be approved by the privacy notice owner and then added to the "Recommendations" section of the notice.

The text is meant to describe only what the code does (`graph_sync.py` v0.4, `graph_score.py`). The legal basis and the list of rights remain those already in the notice.

Use **one** of the two versions below, matching the format of the notice.

## Short version (for a list-style notice)

> **Recommendations:** to order the cards in your feed, we also use your swipes and interests. We copy them, with technical identifiers, into a graph database (Neo4j) so that cards liked by candidates with likes similar to yours can rank higher. If you delete your account, we remove your data from this copy within 24 hours.

## Full version (for a text-style notice)

> ### Recommendations based on similar likes
>
> **What we do.** To order the cards in your feed, AdoptAJob looks at your profile and also at the likes of other candidates. A card liked by candidates who liked the same cards as you can rank higher.
>
> **What data we use.** We keep a copy of your swipes (like, pass, green flag, red flag) and your interests (tags) in a graph database (Neo4j). This copy does not contain your name, email address, CV, messages or photo. It uses technical identifiers, which are still personal data because they relate to you.
>
> **What this means for you.** This is a form of profiling. The graph score only affects the order of the cards in your feed. It does not decide your matches or your applications.
>
> **Red flags.** A red flag also hides cards. On a company card, it hides all cards from that company. On a job card, it hides that card and the company's cards for the same type of role.
>
> **Deletion.** If you delete your account, we remove your data from this copy within 24 hours.

## To check before publication

| Statement | What to verify |
|-----------|----------------|
| Data copied to Neo4j | Compare the list with what `graph_sync.py` actually writes, including the excluded fields. |
| "Within 24 hours" | This is the commitment in REQ-FUNC-004. With `--loop 300`, deletion normally happens at the next sync (about 5 minutes), but the notice should promise the commitment. Confirm that the sync runs continuously in production. |
| "Only affects the order" | True while the graph score is used only for feed ranking (F-04). Revise if it is used elsewhere. |
| Red flag behaviour | Applies once the REQ-ML-004 filter is deployed. |
| Deleted accounts | If A-03 keeps a "deleted account" record (tombstone) for the other person in a match, it must never be copied into Neo4j. |
