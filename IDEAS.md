# Ideas for later

Thought through, but not built. Nothing here is promised.

## Connect devices, without accounts

**The problem.** Trips live in one browser. They do not appear on a second device, Safari deletes them after seven days without a visit, and a link cannot carry photos or be taken back.

**Why no accounts.** Nobody wants an account, people want to keep their trips. A sign-up would stand in front of the first look at the app, and a server that can read private messages would break the promise that a chat stays in the browser.

**The idea.** Scan a code on one device with the other, and both show the same trips.

- Voluntary. Spur keeps working without it, and links stay open to anyone, without an account.
- Trips and photos are encrypted in the browser. The code carries the key, and the server only ever stores what it cannot read.
- A recovery code to write down, because whoever loses all devices and the key loses the trips.
- On top of that: links that include photos, run out, or can be taken back. The key sits behind the `#`, which browsers do not send to the server.

**How.** Cloudflare Workers as the interface, D1 or Durable Objects for the state of the trips, R2 for photos and voice notes, Web Crypto (AES-GCM) in the browser.

**Still open.** What happens when two devices change the same stop, how to delete everything for good, how to keep strangers from filling the storage, what it costs, and which privacy notice it needs.

**When.** Once people who test Spur open a trip again on another device, or lose one. The question to ask them after a week: "Have you opened your trip again? On which device?" Two out of five are reason enough.
