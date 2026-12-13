# Replacement chat section for the "Service Access and Sign-in Guide"

Draft for BUT, 13 Dec 2026. The chat part of the shared sign-in guide was
written before the staff handoff and the long-conversation fix, so some of it is
no longer true. Replace the "Website chat assistant" section (and the "What the
chat cannot see", "Limits" and "Known limitations" parts of it) with the text
below. The fuller operating note is `docs/chat-operations.md` in the repository.

---

## Website chat assistant

Every public page has a round chat button at the bottom right. Visitors can ask
about Bhutan and our trips, and the reply appears word by word. The chat is
**automated**: Google's Gemini writes the replies, and no person reads the
conversation as it happens. It says so to the visitor, with a note not to share
passport, payment or health details.

### What the chat answers from

1. **Admin → FAQ**, the same questions and answers the public pages show. A FAQ
   item can follow a rule kept in Admin → Rules, so the chat and the website
   repeat the same approved wording.
2. **Site content**: tours (name, length, price in its approved currency and
   basis), destinations, experiences, hotels, fees, About Us and contact details.
   Changes reach the chat within about five minutes.
3. **General knowledge** about Bhutan, only when the first two do not cover the
   question. For booking details it points the visitor to the Plan My Trip form
   or the contact details.

### What is saved, and what the chat cannot see

The chat is never given enquiries, travellers' names, emails or phone numbers,
or any admin account. A conversation is **not saved** unless the visitor chooses
**Send this chat to our team** and fills in the short form (name, email, phone
if they wish, a note). It then arrives like any enquiry: a reference number, the
staff email, and a "Chat Enquiry" in Admin → Tour Requests with the conversation
attached. How long sent conversations are kept is for BUT to decide.

### Changing what the chat says

- To change an answer, edit it in Admin → FAQ and save. The next message uses it.
- The greeting and the link offered for talking to a person are set in
  Admin → Contact → Website Chat. The assistant's instructions are written in
  the code and need a developer and a redeploy.

### Limits and messages

| Situation | What the visitor sees | What to do |
| :-: | :-: | :-: |
| More than 20 messages from one address in 10 minutes | "You're sending messages too fast, please wait a moment." | Nothing; it clears on its own. |
| Every Gemini model is at its usage limit | The same "too fast" message | Wait. If it happens often, check the key's limits in Google AI Studio. |
| GEMINI_API_KEY missing or invalid | "Something went wrong. Please try again in a moment." | Set a working key in Vercel and redeploy. |
| A message over 2,000 characters | The same "Something went wrong" | Send a shorter message. |

Long conversations no longer stop working: only the most recent 20 messages are
sent each time, so the chat can continue as long as the visitor likes. The
five-minute content cache is kept separately by each running copy of the site,
so right after an edit some visitors can see the old details for up to five
minutes. The rate limit is approximate and is not applied while Supabase is
unreachable.
