# Website chat: operations note (T06.3)

What the chat on bhutanupwardtravels.bt is, where its answers come from, and how
to change and test them. Items marked **[BUT to confirm]** are decisions for
Bhutan Upward Travels.

## 1. Who runs it

- **Automated, not staffed.** Replies are written by Google's Gemini AI. No
  person reads the conversation, and nothing is sent to staff.
- It runs on the website itself, through `/api/chat`, using the
  `GEMINI_API_KEY` setting in Vercel. The key belongs to the Google account it
  was created under. Moving it to a BUT-owned Google account is part of the
  access inventory (T07.1).
- If Gemini is busy, the site automatically tries up to three backup models
  before showing "Too many messages" or an error.

## 2. Where the answers come from

Each reply is generated from three sources, in this order of priority:

1. **Admin → FAQ.** The same questions and answers the public FAQ shows. If the
   admin list is empty or can't be loaded, the built-in FAQ in the code is used.
2. **Live site content:** tours (names, prices, lengths), destinations,
   experiences, hotels, costs, the About page and Admin → Contact details. This
   is refreshed at most every 5 minutes.
3. **General knowledge** about Bhutan (history, culture, geography), used only
   when the first two don't cover the question.

The chat is told to point visitors to the Plan My Trip form or the operator for
anything booking-specific it can't answer, rather than guess. Like any AI, it
can still word things imperfectly. That's why rule changes (visa, SDF, refunds)
should always be made in Admin → FAQ first, so the chat repeats the approved
wording.

## 3. How to update an answer

1. In the admin, open **FAQ**, then edit or add the question and answer.
2. Save. The public FAQ updates straight away. The chat uses the new text from
   the next message onward.
3. Tour, hotel or contact changes made in their own admin sections reach the
   chat within 5 minutes.

There is no separate chat script to edit. Changing the chat's tone or rules
(the instructions in `frontend/src/lib/gemini.ts`) is a code change.

## 4. How to test a change

Use a staging or preview deployment where possible (see T08), not the live site:

1. Change one FAQ answer, for example the SDF end date.
2. Open the chat and ask that question in your own words.
3. Check the reply uses the new wording. Then change it back, or keep it if it
   was the approved change.

**[BUT to confirm]** Which staging environment to use. Vercel preview
deployments share the live database unless a separate one is set up.

## 5. Sensitive information

- Messages go to Google to generate the reply. The site does **not** save chat
  conversations, and staff can't see them.
- Each message is limited to 2,000 characters, and only the last 20 messages are
  sent with each request. Each visitor's IP address is limited to 20 messages
  every 10 minutes.
- Visitors shouldn't type passport numbers, payment details or health
  information. **[BUT to confirm]** Wording for a short notice under the chat box
  saying so.

## 6. Handing off to staff

The chat can't pass a live conversation to a person. Instead it can show a
handoff link, set in **Admin → Contact → Website Chat** (added 12 Dec, T06.4):

| Field | What it does | While empty |
|---|---|---|
| Greeting | The first message visitors see when they open the chat (up to 300 characters; line breaks kept) | The built-in welcome line ("Kuzu Zangpo La! Ask me anything about touring Bhutan…") |
| Handoff label | Text of a link shown at the bottom of the chat panel at all times, so it is also there after an error (up to 40 characters) | No link |
| Handoff link | Where that link goes: a WhatsApp or other `https://` address (opens in a new tab), `mailto:`, `tel:`, or a page on the site such as `/enquire` | No link |

Label and link must be filled in together; anything other than those link
kinds is refused when saving. Saving updates the live site straight away.

**[BUT to supply]** The approved greeting, the handoff label and where it
leads. Nothing is filled in yet, so the live chat is unchanged. To test a
change first, use staging (T08.1) rather than the live admin.
