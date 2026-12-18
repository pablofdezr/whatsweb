<p align="center">
  <a href="https://pablofdezr.github.io/whatsweb/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
      <img src="docs/logo.svg" width="420" alt="whatsweb">
    </picture>
  </a>
</p>

<p align="center">
  A typed WhatsApp Web SDK for Node.js that runs without a browser.
</p>

<p align="center">
  <a href="https://github.com/pablofdezr/whatsweb/actions/workflows/ci.yml"><img src="https://github.com/pablofdezr/whatsweb/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/@whatsweb/core"><img src="https://img.shields.io/npm/v/@whatsweb/core.svg" alt="npm"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="https://pablofdezr.github.io/whatsweb/"><b>Landing page</b></a>
  &nbsp;&nbsp;
  <a href="https://pablofdezr.github.io/whatsweb/docs/"><b>API documentation</b></a>
</p>

```ts
import { createClient } from '@whatsweb/core';

const wa = createClient({ session: 'my-bot' });

wa.on('ready', (me) => console.log('Connected:', me.number));
wa.command('ping', (ctx) => ctx.reply('pong'));
wa.hears(/hello/i, (ctx) => ctx.react('👋'));

await wa.start();
```

whatsweb lets a Node.js program use a WhatsApp account: receive messages, reply,
send media and manage groups. It is for developers building bots, AI agents and
automations on accounts they own.

There is no Puppeteer and no headless Chromium. whatsweb speaks WhatsApp's native
Multi-Device protocol directly over a WebSocket through
[Baileys 7](https://github.com/WhiskeySockets/Baileys), and wraps it in a fully
typed API with a command router, per-user conversations and the pieces an AI
agent needs.

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [Features](#features)
- [Command router](#command-router)
- [Async/await style](#asyncawait-style)
- [Sending messages](#sending-messages)
- [Groups](#groups)
- [Presence and profile](#presence-and-profile)
- [Conversations](#conversations)
- [AI agents](#ai-agents)
- [Reconnection and rate limiting](#reconnection-and-rate-limiting)
- [LIDs](#lids)
- [Events](#events)
- [Session persistence](#session-persistence)
- [Examples](#examples)
- [API overview](#api-overview)
- [Disclaimer](#disclaimer)

## Install

```bash
npm install @whatsweb/core
# or
pnpm add @whatsweb/core
# or
bun add @whatsweb/core
```

Requires Node 20 or later (or Bun) and an ESM project (`"type": "module"`), since
Baileys 7 is ESM-only.

## Quick start

1. Save the example at the top of this page as `bot.ts` and run it (for example
   with `npx tsx bot.ts`).
2. A QR code is printed in the terminal. Scan it from *WhatsApp > Linked devices*.
3. From another phone, send `!ping` to the linked number. The bot replies `pong`.

The credentials are saved under `.whatsweb_auth/<session>`, so you scan the QR
only once (see [Session persistence](#session-persistence)).

### Link with a pairing code

Without a camera or QR, link with a code instead:

```ts
const wa = createClient({ session: 'my-bot', pairingCode: '34600112233' });
wa.on('pairing_code', (code) => console.log('Enter on your phone:', code));
await wa.start();
```

On the phone: *WhatsApp > Linked devices > Link with phone number*, then enter
the code.

The QR is printed automatically by default. To handle it yourself, listen for
`qr`:

```ts
wa.on('qr', (qr) => qr.printToTerminal()); // or use qr.raw for your own image
```

## Features

- **No browser**: no Puppeteer, no headless Chromium; the Multi-Device protocol over a WebSocket.
- **Command router**: `command`, `hears`, middleware and a rich `Context`.
- **Two styles**: event callbacks or a linear `for await` async iterator.
- **Media from anywhere**: local path, http(s)/S3 URL, Buffer or Node stream, with `sendFromLink` detecting the type.
- **Rich messages**: polls, mentions, stickers, contacts, edit, delete and forward.
- **Groups**: metadata, participants, invite links, create, join and leave.
- **Presence and profile**: presence, profile pictures, status, block list.
- **Per-user conversations**: persistent state, message history, `ask`, and a neutral `toMessages()` for your own LLM or agent.
- **Built for AI agents**: number-based authorization, photos and PDFs ready for the model, voice-note transcription, plain message records for your own database, and one message at a time per chat.
- **Resilient**: auto-reconnect with backoff and optional send rate limiting.
- **LID-aware**: supports WhatsApp's anonymous identity system.
- **Typed**: written in TypeScript, ships `.d.ts`, ESM. Works with npm, pnpm and Bun.

## Command router

```ts
// Commands (default prefixes: '!' and '/'; configurable with commandPrefix)
wa.command('ping', (ctx) => ctx.reply('pong'));
wa.command(['echo', 'say'], (ctx) => ctx.reply(ctx.args.join(' ')));

// Text patterns: RegExp captures land in ctx.match
wa.hears('thanks', (ctx) => ctx.react('🙏'));
wa.hears(/price (\d+)/i, (ctx) => ctx.reply(`That costs ${ctx.match![1]}€`));

// Global middleware (Koa/Telegraf style)
wa.use(async (ctx, next) => {
  if (ctx.isGroup) return; // ignore groups: don't call next()
  await next();
});
```

### The `Context` object

| Property or method                     | Description                                                     |
| -------------------------------------- | --------------------------------------------------------------- |
| `ctx.text`                             | Message text (or the voice-note transcript).                    |
| `ctx.command` / `ctx.args`             | Parsed command name and arguments.                              |
| `ctx.sender`                           | Identity (`.number`, `.displayName`, `.isLid`, ...).            |
| `ctx.chat`                             | Fluent chat handle (`ctx.chat.image(...)`).                     |
| `ctx.isGroup` / `ctx.fromMe`           | Flags.                                                          |
| `ctx.match`                            | The `hears` RegExp result.                                      |
| `ctx.reply(x)` / `ctx.send(x)`         | Reply quoting the message / send without quoting.               |
| `ctx.react('👍')`                      | React to the message.                                           |
| `ctx.replyWithImage(src, { caption })` | Also `replyWithVideo/Audio/Voice/Document/Location/Link`.       |
| `ctx.forward(to)` / `ctx.delete()`     | Forward or delete the message.                                  |
| `ctx.typing()`                         | Show "typing..."; returns a function to stop it.                |
| `ctx.replyWithTyping(text)`            | Show "typing..." briefly, then reply.                           |
| `ctx.media`                            | File details: kind, MIME type, name, size, duration.            |
| `ctx.downloadMedia()`                  | Download the message media as a `Buffer`.                       |
| `ctx.downloadAttachment()`             | Download the file with its details, ready for the model.        |
| `ctx.principal`                        | The user your `authorize` function returned.                    |
| `ctx.awaitReply({ timeoutMs? })`       | Await the next reply in this chat (same sender).                |
| `ctx.conversation`                     | Per-user handle: state, history, `ask`, send.                   |
| `ctx.group`                            | `Group` handle when the message is from a group.                |
| `ctx.message`                          | The raw `Message` (`.raw` for the Baileys object).              |

## Async/await style

For a linear flow instead of callbacks, iterate incoming messages with
`for await`:

```ts
await wa.start();
const me = await wa.waitUntilReady();
console.log('Connected:', me.number);

for await (const ctx of wa.messages()) {
  if (ctx.command === 'ping') await ctx.reply('pong');
  else if (/hello/i.test(ctx.text)) await ctx.react('👋');
}
```

Messages are buffered between iterations, so none are lost. There is also
`wa.stream(event)` to iterate any event, `wa.next(event)` to await a single
event, and an optional `AbortSignal` to stop. Both styles can be mixed.

## Sending messages

`to` accepts a JID or a phone number. Media sources accept a local path, an
http(s) URL (S3 included), a Buffer or a Node stream.

```ts
await wa.sendText('34600112233', 'Hello');
await wa.sendImage('34600112233', './cat.jpg', { caption: 'meow' });
await wa.sendImage('34600112233', 'https://example.com/photo.png');
await wa.sendVoice('34600112233', './note.ogg'); // voice note
await wa.sendDocument('34600112233', './invoice.pdf', { fileName: 'invoice.pdf' });
await wa.sendLocation('34600112233', { latitude: 40.4168, longitude: -3.7038 });

// Fluent chat handle: set the recipient once
const chat = wa.chat('34600112233');
await chat.text('first');
await chat.image('./photo.jpg');
```

### Send from a link

`sendFromLink` sends whatever a URL points to and detects the media kind from
the extension or `Content-Type`:

```ts
await wa.sendFromLink('34600112233', 'https://my-bucket.s3.eu-west-1.amazonaws.com/report.pdf');
await wa.sendFromLink('34600112233', 'https://cdn.example.com/clip.mp4', { caption: 'look' });
await wa.sendFromLink('34600112233', signedUrl, { type: 'image' }); // force the kind
```

A remote URL is fetched by your Node process (not by WhatsApp), then encrypted
and uploaded, so it must be reachable from your server. For a private S3
bucket, pass a presigned URL or stream the object directly:

```ts
const obj = await s3.send(new GetObjectCommand({ Bucket, Key }));
await wa.sendVideo('34600112233', { stream: obj.Body as NodeJS.ReadableStream });
```

### Rich messages

```ts
// Mentions
await wa.sendText('120363...@g.us', 'ping @34600112233', { mentions: ['34600112233'] });

// Poll, sticker, contact
await wa.sendPoll('34600112233', { name: 'Pizza?', options: ['Yes', 'No'] });
await wa.sendSticker('34600112233', './sticker.webp');
await wa.sendContact('34600112233', { fullName: 'Ada Lovelace', phone: '34600112233' });

// Edit, delete, forward
const msg = await wa.sendText('34600112233', 'typo');
await msg.edit('fixed');
await msg.delete(); // for everyone
wa.on('message', (ctx) => ctx.forward('34611111111'));
```

## Groups

```ts
const group = wa.group('120363...@g.us');

const meta = await group.metadata(); // subject, participants, admins...
await group.addParticipants(['34600112233']);
await group.promote(['34600112233']);
await group.setSubject('New name');
console.log(await group.inviteLink()); // https://chat.whatsapp.com/...
await group.leave();

const created = await wa.createGroup('My group', ['34600112233', '34611111111']);
await wa.joinGroupViaLink('https://chat.whatsapp.com/AbCdEf...');

// In a handler, ctx.group is set when the message is from a group
wa.command('link', async (ctx) => {
  if (ctx.group) await ctx.reply(await ctx.group.inviteLink());
});
```

## Presence and profile

```ts
await wa.setPresence('available');
await wa.subscribeToPresence('34600112233');
wa.on('presence', ({ id, presences }) => console.log(id, presences));

await wa.setName('My Bot');
await wa.setStatus('Available 24/7');
await wa.setProfilePicture('./avatar.jpg');

const url = await wa.getProfilePictureUrl('34600112233', true);
const about = await wa.getStatus('34600112233');

await wa.blockUser('34600112233');
const blocked = await wa.getBlocklist();
```

## Conversations

`ctx.conversation` (or `wa.conversation(jid)`) is a per-user handle that
combines sending, persistent state, message history and `ask`. Use it to build
stateful, per-user chat flows.

### Ask and await

```ts
wa.command('signup', async (ctx) => {
  const convo = ctx.conversation;
  const name = await convo.askText('What is your name?');
  const email = await convo.askText('And your email?', { timeoutMs: 60_000 });
  await convo.state.patch({ name, email });
  await convo.text(`Thanks ${name}, you're all set`);
});
```

### Confirm a value

`confirm` sends a yes/no question and interprets the reply. Accepted answers
are configurable; the defaults cover English, Spanish and 👍/👎. Unclear
answers are asked again.

```ts
wa.command('email', async (ctx) => {
  const convo = ctx.conversation;
  const email = await convo.askText('What is your email?');
  if (await convo.confirm(`Confirm your email is ${email}? (yes/no)`)) {
    await convo.state.set('email', email);
    await convo.text('Saved');
  } else {
    await convo.text('No problem, send me the correct one.');
  }
});
```

### Per-user state

State is scoped per chat and persisted through a pluggable store (in memory by
default; implement `StateStore` for Redis, a database, ...).

```ts
wa.on('message', async (ctx) => {
  const count = (await ctx.conversation.state.get<number>('count')) ?? 0;
  await ctx.conversation.state.set('count', count + 1);
  await ctx.reply(`That's message #${count + 1} from you`);
});

createClient({ stateStore: myRedisStore }); // bring your own store
```

### Message history

The client keeps a bounded, in-memory history per chat (messages seen and sent).

```ts
const recent = ctx.conversation.history(); // Message[] (oldest first)
```

Tune it with `createClient({ history: { limit: 50, maxChats: 1000 } })` or turn
it off with `createClient({ history: false })`.

### Bring your own LLM

whatsweb does not wrap any model. `toMessages()` turns the conversation into a
transcript that you pass to your own agent (for example the
[Vercel AI SDK](https://sdk.vercel.ai)), so you keep full control of the model,
tools and streaming. For production agents, see [AI agents](#ai-agents).

```ts
import { generateText } from 'ai';
import { openai } from '@ai-sdk/openai';

wa.on('message', async (ctx) => {
  const { text } = await generateText({
    model: openai('gpt-4o-mini'),
    system: 'You are a helpful WhatsApp assistant. Keep replies short.',
    messages: ctx.conversation.toMessages({ limit: 20 }),
  });
  await ctx.replyWithTyping(text); // shows "typing..." then replies
});
```

`toMessages()` maps your messages to `assistant` turns and the other party's to
`user` turns, the `{ role, content }` shape agent SDKs expect. Files are
described in text (`[image]`, `[document: a.pdf]`), and in groups each turn is
prefixed with the sender's name.

## AI agents

Everything an agent with private data needs. The full example is
[`examples/ai-bot.ts`](./examples/ai-bot.ts): authorized users in several
organizations, tools that check access per organization, files and voice notes.

### Authorization

`authorize` runs for every incoming message before anything else. Return your
user to let the message through, or `null` to reject it. Rejected messages
never reach handlers, `ask()`, transcription or the history: they only emit
`unauthorized`. If `authorize` throws (for example, the database is down), the
message is rejected.

```ts
const wa = createClient({
  // Private data: only known numbers, and only in private chats (a reply in a
  // group is visible to every member).
  authorize: async ({ phone, isGroup }) =>
    !isGroup && phone ? await db.findUserByPhone(phone) : null,
});

wa.on('unauthorized', ({ ctx }) => ctx.reply('This number is not authorized.'));

wa.use(async (ctx) => {
  const user = ctx.principal!; // what authorize returned
  // check user.organizations in every tool before reading or changing data
});
```

`phone` is the number WhatsApp reports, resolved from the LID when WhatsApp
hides it. When it can't be resolved it is `undefined`: reject those. Never
authorize by `name`, which the sender chooses. Type `ctx.principal` once:

```ts
declare module '@whatsweb/core' {
  interface Register {
    principal: { id: string; organizations: string[] };
  }
}
```

### Files in

`ctx.media` describes the file without downloading it (kind, MIME type, file
name, size, duration, voice note or not). `ctx.downloadAttachment()` returns it
with its bytes, and `toModelPart()` turns it into an image or file part:

```ts
if (ctx.media?.mimetype === 'application/pdf') {
  const pdf = await ctx.downloadAttachment();
  await generateText({
    model,
    messages: [{ role: 'user', content: [toModelPart(pdf), { type: 'text', text: 'Summarize it' }] }],
  });
}
```

### Voice notes

Most models don't take audio, so plug in any speech-to-text service with
`transcribe`. Authorized voice notes and audio files are transcribed before
they reach handlers; the text is in `ctx.text` and in the message record.

```ts
import { transcribe } from 'ai';

createClient({
  transcribe: async (audio) =>
    (await transcribe({ model: 'openai/gpt-4o-mini-transcribe', audio: audio.data })).text,
});
```

To answer with a voice note, pass any audio to `sendVoice` or
`ctx.replyWithVoice` (MP3 from a text-to-speech API, WAV, M4A...). It is
converted to OGG/Opus, the only format WhatsApp plays as a voice note. This
needs [`ffmpeg`](https://ffmpeg.org) installed (or `ffmpegPath`). Images,
videos, audio and documents are sent with their real MIME type, detected from
the content or the file name.

### Your own message store

Keep the conversation in your own database with your own schema. Every message
(incoming, and the ones you send) is emitted as `message_create`.
`message.toRecord()` turns it into plain data: id, chat, sender (phone, LID,
name), timestamp, text, transcript, file details, quoted message, mentions.
Store `serializeMessage(message)` next to it to download the file, quote or
forward the message later with `client.restoreMessage()`.

```ts
const wa = createClient({ history: false }); // you keep the history

wa.use(async (ctx) => {
  await db.insertMessage({ ...ctx.message.toRecord(), raw: serializeMessage(ctx.message) });
  const rows = await db.lastMessages(ctx.chatId, 20);
  const { text } = await generateText({ model, messages: toModelMessages(rows) });
  await ctx.reply(text);
});
```

`toModelMessages(rows)` reads any rows with these fields (a `MessageRecord`
fits as is). Add an `attachment` (bytes, or the URL where you stored the file,
plus its `mimetype`) and images and PDFs are passed to the model as files.

Edits and deletes arrive as `message_edit` and `message_delete`, so you can
update the stored rows.

### One message at a time per chat

By default the messages of each chat are handled in order, one at a time:
three quick messages from a user don't start three replies at once. Different
chats still run in parallel. A message taken as the answer to `ask()` isn't
handled again. Use `concurrency: 'parallel'` to opt out, and
`await wa.whenIdle()` before `destroy()` to let in-flight replies finish.

## Reconnection and rate limiting

Auto-reconnect is on by default with exponential backoff, and stops on logout or
a manual `destroy()`. WhatsApp may ban numbers that send too fast, so you can
space messages out with `rateLimitMs`:

```ts
createClient({
  autoReconnect: true, // default
  maxReconnectAttempts: 10, // default: Infinity
  reconnectDelayMs: 1000, // base backoff, capped at 30s
  rateLimitMs: 1000, // at least 1s between outgoing messages (off by default)
});
```

An emitted `error` without a listener would crash the process (Node behavior),
so the SDK only emits it when you're listening; otherwise it goes to the
logger. Attaching `wa.on('error', ...)` is still recommended.

## LIDs

WhatsApp gives each user a LID (`...@lid`), an anonymous identity that hides
their phone number. The SDK handles it transparently:

```ts
wa.on('message', (ctx) => {
  ctx.sender.isLid; // is the identity a LID?
  ctx.sender.number; // phone number if known (may be undefined with a LID)
  ctx.sender.displayName; // best available name
});

await wa.getLid('34600112233'); // LID for a number, if WhatsApp exposes it
```

## Events

```ts
wa.on('qr', (qr) => qr.printToTerminal()); // or use qr.raw for your own image
wa.on('pairing_code', (code) => {});
wa.on('ready', (info) => {}); // { jid, lid, number, name }
wa.on('message', (ctx) => {}); // incoming (not your own)
wa.on('message_create', (ctx) => {}); // every message, including the ones you send
wa.on('message_edit', ({ chatId, id, message }) => {}); // message.body is the new text
wa.on('message_delete', ({ chatId, id, fromMe }) => {});
wa.on('reaction', ({ emoji, key, fromMe }) => {});
wa.on('unauthorized', ({ identity, ctx }) => {}); // rejected by authorize
wa.on('presence', ({ id, presences }) => {}); // after subscribeToPresence
wa.on('disconnected', ({ code, reconnecting }) => {});
wa.on('logged_out', () => {}); // unlinked from the phone
wa.on('error', (err) => {});
```

## Session persistence

Credentials are stored on disk under `.whatsweb_auth/<session>` (`LocalAuth`),
so you scan the QR only once. Use different `session` names for multiple
accounts, or implement the `AuthStrategy` interface for a custom store:

```ts
import { createClient, LocalAuth } from '@whatsweb/core';

const wa = createClient({
  authStrategy: new LocalAuth({ clientId: 'account-1', dataPath: './sessions' }),
});
```

If WhatsApp ends the session (the device is unlinked from the phone, or the
session expires), the stored credentials can't be used again, so they are
deleted and `logged_out` is emitted. Call `start()` to link again with a new QR.
Pass `clearSessionOnLogout: false` to keep them and handle it yourself.

```ts
wa.on('logged_out', () => wa.start()); // show a fresh QR right away
```

### Credentials in a database

On servers and containers, keep the session in your database with
`KeyValueAuth`: implement four methods over any key/value table.

```ts
import { createClient, KeyValueAuth } from '@whatsweb/core';

// CREATE TABLE whatsapp_auth (key text PRIMARY KEY, value text NOT NULL);
const wa = createClient({
  authStrategy: new KeyValueAuth({
    session: 'agent',
    store: {
      get: async (key) =>
        (await pool.query('SELECT value FROM whatsapp_auth WHERE key = $1', [key])).rows[0]?.value,
      set: async (key, value) => {
        await pool.query(
          'INSERT INTO whatsapp_auth (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2',
          [key, value],
        );
      },
      delete: async (key) => {
        await pool.query('DELETE FROM whatsapp_auth WHERE key = $1', [key]);
      },
      deleteByPrefix: async (prefix) => {
        await pool.query('DELETE FROM whatsapp_auth WHERE starts_with(key, $1)', [prefix]);
      },
    },
  }),
});
```

Only one running client may use a session at a time.

### Multiple accounts

Run several numbers in one process: one `Client` per account with a distinct
`session` (each gets its own credentials folder).

```ts
const accounts = ['personal', 'work'];
const clients = accounts.map((name) => createClient({ session: name }));

for (const wa of clients) {
  wa.on('ready', (me) => console.log('connected:', me.number));
  wa.command('ping', (ctx) => ctx.reply('pong'));
}
await Promise.all(clients.map((wa) => wa.start()));
```

## Examples

The [`examples/`](./examples) folder has runnable scripts. From a clone of the
repository, after `npm install`. Some take arguments; the comment at the top
of each file shows how to run it.

| Script                    | File                                                   | What it shows                                     |
| ------------------------- | ------------------------------------------------------ | ------------------------------------------------- |
| `npm run example:bot`     | [`ping-bot.ts`](./examples/ping-bot.ts)                | Command router, patterns and middleware.          |
| `npm run example:hello`   | [`hello-bot.ts`](./examples/hello-bot.ts)              | `hears` with a case-insensitive RegExp.           |
| `npm run example:async`   | [`async-bot.ts`](./examples/async-bot.ts)              | The same bot with a `for await` loop.             |
| `npm run example:send`    | [`send-message.ts`](./examples/send-message.ts)        | Send a single message and exit.                   |
| `npm run example:pair`    | [`pair-with-code.ts`](./examples/pair-with-code.ts)    | Link with a pairing code instead of a QR.         |
| `npm run example:multi`   | [`multi-account.ts`](./examples/multi-account.ts)      | Several accounts in one process.                  |
| `npm run example:ai`      | [`ai-bot.ts`](./examples/ai-bot.ts)                    | An AI agent with authorization, files and voice.  |

## API overview

**`createClient(options)`**: `session`, `authStrategy`, `pairingCode`,
`autoReconnect`, `maxReconnectAttempts`, `reconnectDelayMs`, `rateLimitMs`,
`stateStore`, `history`, `printQRInTerminal`, `deviceName`, `markOnlineOnConnect`,
`clearSessionOnLogout`, `commandPrefix`, `logger`, `authorize`, `transcribe`,
`concurrency`, `ffmpegPath`.

**Client**

- Lifecycle: `start` / `initialize` / `waitUntilReady` / `logout` / `destroy`.
- Router: `use` / `command` / `hears`.
- Async: `messages` / `stream` / `next` / `waitForMessage` / `whenIdle`.
- Agents: `resolveIdentity` / `getPhoneForLid` / `restoreMessage`, plus
  `toModelMessages` / `toModelPart` / `serializeMessage` / `toOggOpus`.
- Conversations: `conversation(id)` / `stateFor(id)` / `historyFor(id)` / `clearHistory(id?)`.
- Send: `send` / `sendText` / `sendImage` / `sendVideo` / `sendAudio` / `sendVoice`
  / `sendDocument` / `sendLocation` / `sendFromLink` / `sendPoll` / `sendSticker` /
  `sendContact`.
- Messages: `react` / `editMessage` / `deleteMessage` / `forwardMessage`.
- Groups: `group(id)` and `getGroupMetadata` / `createGroup` / participant operations /
  subject and description / invite links / `joinGroupViaLink` / `leaveGroup`.
- Presence and profile: `setPresence` / `subscribeToPresence` / `getProfilePictureUrl`
  / `setProfilePicture` / `removeProfilePicture` / `setName` / `setStatus` /
  `getStatus` / `blockUser` / `unblockUser` / `getBlocklist`.
- Queries: `chat(id)` / `isRegisteredUser` / `getLid`.
- `socket`: the raw Baileys `WASocket` (escape hatch).

The full typed API reference is at
[pablofdezr.github.io/whatsweb/docs](https://pablofdezr.github.io/whatsweb/docs/)
(built with Docusaurus and TypeDoc; run `npm run docs` locally). Changes are
listed in [`CHANGELOG.md`](./CHANGELOG.md).

## Disclaimer

WhatsApp does not offer a public API for unofficial clients. Automating user
accounts may violate their Terms of Service and get the number banned. Use at
your own risk and only with accounts you own. Not affiliated with WhatsApp or
Meta.

## Contributing

Development, testing and release notes are in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

## License

MIT © Pablo Fernández Ruiz
