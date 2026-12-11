# Get a Band Notification When the AI Is Done: Sending PC Notifications to a Phone and Smart Band with KDE Connect

I use several AI tools at once, and the waiting added up. I would check progress in one window, see whether another one had finished, then go back to the first. There were things I could have done in that time, and I often missed them because I was watching the screen.

So I changed the setup. While the AI works, I do my own work, and I check back when my band buzzes. For that, a notification on the PC had to reach my wrist. This post walks through the setup. I first posted it as a thread on X; the step-by-step screenshots are in the [original thread](https://x.com/meme_n_chaos/status/2131073781259198784) (Korean UI).

## How it fits together

Notifications go PC → phone → band (or watch).

- KDE Connect handles PC to phone. It is on the Microsoft Store for Windows, the Play Store for Android and the App Store for iPhone.
- The band's own phone app handles phone to band, through its app notification setting. It forwards the KDE Connect notification that shows up on the phone.
- The AI tool gets a hook that runs a KDE Connect command when it finishes.

The steps are: install, pair, enable plugins, set up the band app, add the hook, test.

## 1. Install

- PC: install KDE Connect from the store.
- Phone: in the Wi-Fi settings, change the IP from DHCP to static, then install KDE Connect.

KDE Connect connects when the PC and phone are on the same network. I set this up with both on one home Wi-Fi network.

## 2. Pair

Open KDE Connect on both the PC and the phone and pair them: request on one side, accept on the other.

## 3. Plugins

Features are split into plugins, so the notification plugins have to be on at both ends.

- PC: KDE Connect → click the paired device → plugin settings → check "Send notifications"
- Phone: KDE Connect app → plugin settings → turn on "Receive notifications"

## 4. Band (watch) app

The band only shows notifications from apps you allow. Add KDE Connect to that list.

- Band app → notification settings → app notifications → manage apps → check KDE Connect

I use a Mi Band, so the menus above are from its app. Other bands and watches may name things differently.

## 5. Hook the AI tool

At this point a PC notification reaches the band through the phone. What is left is making the AI tool send one when it finishes.

I asked the AI tool I use (Claude Code):

> Set it up so our computer sends notifications to my phone through KDE Connect.

Claude Code said this needed a hook, asked whether to add one to `~/.claude/settings.json`, and added it when I said yes. Here is the result for anyone who wants to do it by hand. The device ID and paths are placeholders.

A notification goes out in two cases:

- `Stop`: Claude has finished a reply
- `Notification`: Claude is waiting for a permission or an answer (`permission_prompt`, `elicitation_dialog`)

The part added to `settings.json`:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node \"C:/Users/<user>/.claude/hooks/kdeconnect-notify.js\"",
            "timeout": 10,
            "async": true
          }
        ]
      }
    ],
    "Notification": [
      {
        "matcher": "permission_prompt|elicitation_dialog",
        "hooks": [
          {
            "type": "command",
            "command": "node \"C:/Users/<user>/.claude/hooks/kdeconnect-notify.js\"",
            "timeout": 10,
            "async": true
          }
        ]
      }
    ]
  }
}
```

The script builds a message from what Claude Code passes in and sends it to the phone as a ping with the KDE Connect command-line tool (`kdeconnect-cli`). The message starts with the working folder's name, and for a finished reply it includes the first 180 characters of that reply. (The message labels are in Korean in my copy; they are translated here.)

```js
// kdeconnect-notify.js
const { spawnSync } = require("child_process");
const path = require("path");

const DEVICE_ID = process.env.KDECONNECT_DEVICE_ID || "<device id>";
const CLI = "C:/Users/<user>/AppData/Local/Microsoft/WindowsApps/kdeconnect-cli.exe";
const MAX = 180;

if (process.env.KDECONNECT_NOTIFY === "0") process.exit(0);

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input = {};
  try { input = JSON.parse(raw || "{}"); } catch (_) {}

  const tag = input.cwd ? `[${path.basename(input.cwd)}] ` : "";
  let msg;
  if (input.hook_event_name === "Notification") {
    msg = `${tag}Needs you: ${input.message || "Claude is waiting"}`;
  } else {
    const last = (input.last_assistant_message || "").replace(/\s+/g, " ").trim();
    msg = last ? `${tag}Done: ${last}` : `${tag}Claude finished`;
  }
  if (msg.length > MAX) msg = msg.slice(0, MAX - 1) + "…";

  spawnSync(CLI, ["-d", DEVICE_ID, "--ping-msg", msg], { timeout: 8000, windowsHide: true });
  process.exit(0);
});
```

Run `kdeconnect-cli -l` on the PC to get the device ID. The path above is where the Microsoft Store version puts the tool.

Other AI tools work the same way if they can run a command when a task ends: point that at the same `kdeconnect-cli` command. If you are not sure how, asking the tool itself with a sentence like the one above is the quickest route.

## Test

Once everything is set, check two things.

1. Connection: in KDE Connect on the PC, click "Send ping". If the band reacts, it works.
2. AI notification (if you added the hook): ask the AI tool to test the notification. If the band reacts, that works too.

I sent Claude Code "test the notification again". It replied that it had not sent anything itself in that reply, and that the Stop hook would notify my phone when the turn ended. When that reply finished, the band got the notification.

## Things to know

- The PC and phone have to be on the same network. If the phone moves to another Wi-Fi network or mobile data, notifications stop.
- The `Stop` hook runs after every reply. Many short back-and-forth messages mean many buzzes.
- The start of each reply shows up on the phone and band screens as is. Keep that in mind if other people can see them.
- To turn it off for a while, set the environment variable `KDECONNECT_NOTIFY=0` or remove the hooks from `settings.json`.

If it still does not connect after all this, ask the AI you use and work through it together.
