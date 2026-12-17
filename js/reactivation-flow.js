/* ============================================================
   Static data for the /lead-reactivation walkthrough. No API calls.

   Everything inside the walkthrough is a stand-in: the business is
   "Acme Outdoors", the sender is "Sam", and every email, label and
   address here is a short sample written for this page.

   Nodes
   - h: [col, row] for the wide layout (left to right).
   - v: [lane, row] for the narrow layout (top to bottom). Lane 0 is
     the centre line; answer nodes sit in four lanes from -1.5 to 1.5.
   - label / caption can be { july, v2 } when the switch changes them.

   Edges
   - kind "jump": an answer leaving an email for the answer check.
     Drawn only when the chosen person's path uses it.
   - dir "down": leaves from under the node instead of its side
     (wide layout only; the narrow layout is always top to bottom).

   Personas
   - steps.july / steps.v2: one entry per Next press.
     node or nodes: what lights up. edges: edges that light with it.
     say: the one sentence shown. email: a sample from EMAILS.
     labels: labels added. actions: Version 2 extras.
     cap: node captions to show from this step on.
     stop: the node is where this path stops (shown as stopped).
   ============================================================ */

const RX_ICONS = {
  people: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><path d="M15.5 5.8a3 3 0 0 1 0 5.4"/><path d="M17.5 14.6c1.6.7 2.6 2.2 3 4.4"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4.5 7 7.5 6 7.5-6"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  quiet: '<path d="M6.5 16v-5a5.5 5.5 0 0 1 9.2-4"/><path d="M17.5 10.5V16l1.5 2H9"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/><path d="m4.5 4.5 15 15"/>',
  tap: '<path d="M9.5 12V5.8a1.6 1.6 0 0 1 3.2 0V11"/><path d="M12.7 10.2a1.6 1.6 0 0 1 3.2 0V11"/><path d="M15.9 10.8a1.6 1.6 0 0 1 3.1.4V15a5.5 5.5 0 0 1-5.5 5.5h-1.2a5.5 5.5 0 0 1-4.7-2.7l-2-3.4a1.5 1.5 0 0 1 2.5-1.6L9.5 14.5"/>',
  shield: '<path d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  calendarCheck: '<rect x="4" y="5.5" width="16" height="14" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="m9.5 14.6 2 2 3.6-3.6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  book: '<path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M9 8.5h6"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  phone: '<path d="M6.6 4h2.9l1.5 3.9-1.9 1.4a10.5 10.5 0 0 0 5.6 5.6l1.4-1.9 3.9 1.5v2.9a1.9 1.9 0 0 1-2 1.9A15.5 15.5 0 0 1 4.7 6a1.9 1.9 0 0 1 1.9-2z"/>',
  message: '<path d="M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1z"/>',
};

const RX_NODES = [
  { id: "list", type: "start", icon: "people", label: "The list", caption: "About 1,900 people", h: [0, 0], v: [0, 0] },
  { id: "r1", type: "email", icon: "mail", label: "Round 1", caption: "Four answers", h: [1, 0], v: [0, 1] },
  { id: "opened", type: "branch", icon: "eye", label: "Opened it?", caption: "Checked after a day", h: [2, 0], v: [0, 2] },
  { id: "r2b", type: "email", icon: "mail", label: "Round 2B", caption: "Day 4, shorter", h: [3, -0.62], v: [-0.9, 3] },
  { id: "r2a", type: "email", icon: "mail", label: "Round 2A", caption: "Day 4, new subject", h: [3, 0.62], v: [0.9, 3] },
  { id: "r3", type: "email", icon: "mail", label: "Round 3", caption: "Day 9, two answers", h: [4, 0], v: [0, 4] },
  { id: "r4", type: "email", icon: "mail", label: "Round 4", caption: "Day 15, last one", h: [5, 0], v: [0, 5] },
  { id: "silent", type: "end", icon: "quiet", label: "Silent", caption: "Day 22", h: [6, 0], v: [0, 6] },
  {
    id: "gate",
    type: "gate",
    icon: { july: "tap", v2: "shield" },
    label: { july: "Tap counts", v2: "Real visit?" },
    caption: "From any email",
    h: [2, 1.72],
    v: [0, 7],
  },
  { id: "planning", type: "answer", icon: "calendarCheck", label: "Planning", caption: "", h: [0.5, 2.9], v: [-1.5, 8] },
  { id: "later", type: "answer", icon: "clock", label: "Later", caption: "", h: [1.5, 2.9], v: [-0.5, 8] },
  { id: "learning", type: "answer", icon: "book", label: "Learning", caption: "", h: [2.5, 2.9], v: [0.5, 8] },
  { id: "notforme", type: "answer", icon: "ban", label: "Not for me", caption: "", h: [3.5, 2.9], v: [1.5, 8] },
  { id: "call", type: "channel", icon: "phone", label: "Call", caption: "", h: [-0.1, 4], v: [-1.5, 9] },
  { id: "text", type: "channel", icon: "message", label: "Text", caption: "", h: [0.5, 4], v: [-0.5, 9] },
  { id: "email", type: "channel", icon: "mail", label: "Email", caption: "", h: [1.1, 4], v: [0.5, 9] },
];

const RX_EDGES = [
  { id: "list-r1", from: "list", to: "r1" },
  { id: "r1-opened", from: "r1", to: "opened" },
  { id: "opened-r2b", from: "opened", to: "r2b", label: "Opened" },
  { id: "opened-r2a", from: "opened", to: "r2a", label: "Not opened" },
  { id: "r2b-r3", from: "r2b", to: "r3" },
  { id: "r2a-r3", from: "r2a", to: "r3" },
  { id: "r3-r4", from: "r3", to: "r4" },
  { id: "r4-silent", from: "r4", to: "silent" },
  { id: "r1-gate", from: "r1", to: "gate", kind: "jump" },
  { id: "r3-gate", from: "r3", to: "gate", kind: "jump" },
  { id: "gate-planning", from: "gate", to: "planning", dir: "down" },
  { id: "gate-later", from: "gate", to: "later", dir: "down" },
  { id: "gate-learning", from: "gate", to: "learning", dir: "down" },
  { id: "gate-notforme", from: "gate", to: "notforme", dir: "down" },
  { id: "planning-call", from: "planning", to: "call", dir: "down" },
  { id: "planning-text", from: "planning", to: "text", dir: "down" },
  { id: "planning-email", from: "planning", to: "email", dir: "down" },
];

// Short samples in the spirit of the real emails, written for this
// page. "from" is filled in by the July / Version 2 switch.
const RX_FROM = {
  july: "noreply@mail.example.com",
  v2: "hello@example.com",
};
const RX_EMAILS = {
  r1: {
    subject: "Quick question about your cabin plans",
    lines: ["It’s been a while since you signed up, and plans change. Rather than guess, I thought I’d ask. Where are you up to?"],
    buttons: ["I’m planning", "Later on", "Just learning", "Not for me"],
    after: "One tap is all it takes, or just write back.",
  },
  r2b: {
    subject: "A shorter one",
    lines: ["My last email was on the long side, so this one isn’t. Where are you at?"],
    buttons: ["I’m planning", "Later on", "Just learning", "Not for me"],
  },
  r2a: {
    subject: "Did my last email get buried?",
    lines: ["The same question as Round 1, word for word, under a new subject line."],
    buttons: ["I’m planning", "Later on", "Just learning", "Not for me"],
  },
  r3: {
    subject: "Keep in touch, or leave it here?",
    lines: ["No reply yet, and that’s fine. Inboxes are busy. Just two options this time."],
    buttons: ["Maybe later", "Not for me"],
    after: "Either answer helps me.",
  },
  r4: {
    subject: "Signing off on this one",
    lines: ["This is my final email about it. If now isn’t the time, that’s completely fine."],
    buttons: ["Ask me again later"],
  },
  ackPlanning: {
    subject: "Great, what’s the best way to talk?",
    lines: ["Thanks for letting me know. How would you like me to get in touch?"],
    buttons: ["Call me", "Text me", "Email me"],
  },
  ackNotForMe: {
    subject: "Understood, and thank you",
    lines: ["Thanks for letting me know. You won’t get any more project emails from me. Good luck with what’s next."],
  },
};

const RX_LIST_STEP = { node: "list", say: "One of about 1,900 people on a list that built up over five years. Nobody knows where they stand now." };
const RX_ROUND1 = (say) => ({ node: "r1", edges: ["list-r1"], say, email: "r1" });
const RX_GATE_JULY = (from) => ({ node: "gate", edges: [from], say: "In July, any tap on an answer counted straight away.", cap: { gate: "Counted" } });
const RX_GATE_V2 = (from) => ({ node: "gate", edges: [from], say: "The answer opens a short page first. A real person lands on it, so the answer counts.", cap: { gate: "Real visit, counted" } });

const RX_PERSONAS = [
  {
    id: "planning",
    label: "Taps “I’m planning”",
    steps: {
      july: [
        RX_LIST_STEP,
        RX_ROUND1("Round 1 arrives from Sam: one question and four one-tap answers. They tap “I’m planning”."),
        RX_GATE_JULY("r1-gate"),
        {
          node: "planning",
          edges: ["gate-planning"],
          say: "They’re labelled Ready now and the follow-ups stop. Sam’s reply asks how they’d like to be contacted.",
          email: "ackPlanning",
          labels: ["Ready now"],
          cap: { planning: "Ready now" },
        },
        {
          node: "call",
          edges: ["planning-call"],
          say: "They pick a call. That added a label and nothing else. Nobody on the team was told a ready buyer was waiting.",
          labels: ["Prefers a call"],
          none: "No alert, no task",
          cap: { call: "Label only" },
        },
      ],
      v2: [
        RX_LIST_STEP,
        RX_ROUND1("Round 1 arrives from Sam: one question and four one-tap answers. They tap “I’m planning”."),
        RX_GATE_V2("r1-gate"),
        {
          node: "planning",
          edges: ["gate-planning"],
          say: "They’re labelled Ready now and the follow-ups stop. Sam’s reply, from an address someone reads, asks how they’d like to be contacted.",
          email: "ackPlanning",
          labels: ["Ready now"],
          cap: { planning: "Ready now" },
        },
        {
          node: "call",
          edges: ["planning-call"],
          say: "They pick a call. Version 2 adds the label, alerts the team straight away and creates a call task with their details.",
          labels: ["Prefers a call"],
          actions: ["Team alert sent", "Call task created"],
          cap: { call: "Alert and call task" },
        },
      ],
    },
  },
  {
    id: "opened",
    label: "Opened, didn’t tap",
    steps: {
      july: [
        RX_LIST_STEP,
        RX_ROUND1("Round 1 arrives. They open it, read a little, and don’t tap anything."),
        { node: "opened", edges: ["r1-opened"], say: "A day later the system checks: they opened it. If no answer comes, the first email was probably too long.", cap: { opened: "Opened" } },
        {
          node: "r2b",
          edges: ["opened-r2b"],
          say: "Day 4, still no answer. They’re labelled and sent a shorter version with the same four answers.",
          email: "r2b",
          labels: ["Opened, no answer"],
        },
        { node: "r3", edges: ["r2b-r3"], say: "Day 9: just two answers this time. They tap “Not for me”.", email: "r3" },
        RX_GATE_JULY("r3-gate"),
        {
          node: "notforme",
          edges: ["gate-notforme"],
          say: "They’re labelled Not for me and the follow-ups stop. Sam’s reply promises to take them off, but in July nothing actually removed them.",
          email: "ackNotForMe",
          labels: ["Not for me"],
          none: "Still on the marketing list",
          cap: { notforme: "Label only" },
        },
      ],
      v2: [
        RX_LIST_STEP,
        RX_ROUND1("Round 1 arrives. They open it, read a little, and don’t tap anything."),
        { node: "opened", edges: ["r1-opened"], say: "A day later the system checks: they opened it. If no answer comes, the first email was probably too long.", cap: { opened: "Opened" } },
        {
          node: "r2b",
          edges: ["opened-r2b"],
          say: "Day 4, still no answer. They’re labelled and sent a shorter version with the same four answers.",
          email: "r2b",
          labels: ["Opened, no answer"],
        },
        { node: "r3", edges: ["r2b-r3"], say: "Day 9: just two answers this time. They tap “Not for me”.", email: "r3" },
        RX_GATE_V2("r3-gate"),
        {
          node: "notforme",
          edges: ["gate-notforme"],
          say: "They’re labelled Not for me and the follow-ups stop. Version 2 also removes them from marketing, so the promise in Sam’s reply is kept.",
          email: "ackNotForMe",
          labels: ["Not for me"],
          actions: ["Removed from marketing"],
          cap: { notforme: "Off marketing" },
        },
      ],
    },
  },
  {
    id: "never",
    label: "Never opened",
    steps: {
      july: [
        RX_LIST_STEP,
        RX_ROUND1("Round 1 arrives, but it’s never opened."),
        { node: "opened", edges: ["r1-opened"], say: "A day later the system checks: not opened. They probably never saw it.", cap: { opened: "Not opened" } },
        {
          node: "r2a",
          edges: ["opened-r2a"],
          say: "Day 4, still nothing. They’re labelled and get the same question under a new subject line.",
          email: "r2a",
          labels: ["Never opened"],
        },
        { node: "r3", edges: ["r2a-r3"], say: "Day 9: a shorter email with just two answers. No reply.", email: "r3" },
        { node: "r4", edges: ["r3-r4"], say: "Day 15: the last one, and it says so. One answer, for anyone who’s still interested.", email: "r4" },
        { node: "silent", edges: ["r4-silent"], say: "Day 22: still nothing, so they’re labelled Silent and left alone. Even silence is now a group the team can use.", labels: ["Silent"], cap: { silent: "Labelled" } },
      ],
      v2: [
        RX_LIST_STEP,
        RX_ROUND1("Round 1 arrives, but it’s never opened."),
        { node: "opened", edges: ["r1-opened"], say: "A day later the system checks: not opened. They probably never saw it.", cap: { opened: "Not opened" } },
        {
          node: "r2a",
          edges: ["opened-r2a"],
          say: "Day 4, still nothing. They’re labelled and get the same question under a new subject line.",
          email: "r2a",
          labels: ["Never opened"],
        },
        { node: "r3", edges: ["r2a-r3"], say: "Day 9: a shorter email with just two answers. No reply.", email: "r3" },
        { node: "r4", edges: ["r3-r4"], say: "Day 15: the last one, and it says so. One answer, for anyone who’s still interested.", email: "r4" },
        { node: "silent", edges: ["r4-silent"], say: "Day 22: still nothing, so they’re labelled Silent and left alone. Version 2 treats this person the same way.", labels: ["Silent"], cap: { silent: "Labelled" } },
      ],
    },
  },
  {
    id: "scanner",
    label: "Email scanner",
    steps: {
      july: [
        { node: "list", say: "This address sits behind email security software, like many work inboxes do." },
        RX_ROUND1("Round 1 arrives. Before anyone reads it, the scanner opens every link to check it’s safe."),
        { node: "gate", edges: ["r1-gate"], say: "In July, opening an answer was the answer. All four count at once.", cap: { gate: "Counted four times" } },
        {
          nodes: ["planning", "later", "learning", "notforme"],
          edges: ["gate-planning", "gate-later", "gate-learning", "gate-notforme"],
          say: "Four labels land on one person, four different replies go out, and the follow-ups stop. Nobody has read a word.",
          labels: ["Ready now", "Later", "Learning", "Not for me"],
        },
        {
          node: "planning",
          say: "One of those replies asks how they’d like to be contacted. The scanner opens those links too.",
          email: "ackPlanning",
        },
        {
          nodes: ["call", "text", "email"],
          edges: ["planning-call", "planning-text", "planning-email"],
          say: "Call, text and email all count. Across many inboxes, this is the pattern behind July’s three nearly identical counts.",
          labels: ["Prefers a call", "Prefers text", "Prefers email"],
        },
      ],
      v2: [
        { node: "list", say: "This address sits behind email security software, like many work inboxes do." },
        RX_ROUND1("Round 1 arrives. Before anyone reads it, the scanner opens every link to check it’s safe."),
        {
          node: "gate",
          edges: ["r1-gate"],
          stop: true,
          say: "Each answer opens a short page that needs a real visit. A scanner never makes one, so it stops here.",
          cap: { gate: "Not a real visit" },
        },
        {
          node: "gate",
          stop: true,
          say: "No labels and no replies. The follow-ups carry on as normal, so the person behind the inbox can still answer for real.",
          none: "No labels added",
        },
      ],
    },
  },
];

const RX_FLOW = { icons: RX_ICONS, nodes: RX_NODES, edges: RX_EDGES, from: RX_FROM, emails: RX_EMAILS, personas: RX_PERSONAS };
