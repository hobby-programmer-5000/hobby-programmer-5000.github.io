# Get a Band Notification When the AI Is Done: Sending PC Notifications to a Phone and Smart Band with KDE Connect

I use several AI tools at once, and the waiting added up. I would check progress in one window, see whether another had finished, then go back to the first. There were things I could have done in that time, and I often missed them because I was watching the screen.

So I changed the setup. While the AI works, I do my own work and check back when my band buzzes. For that, a notification on the PC had to reach my wrist.

This post walks through the setup. I first posted it as a thread on X; the step-by-step screenshots are in the [original thread](https://x.com/meme_n_chaos/status/2131073781259198784) (Korean UI).

## How it fits together

Notifications go PC → phone → band (or watch).

- PC → phone: KDE Connect sends PC notifications to the phone.
- Phone → band: the band's phone app forwards the KDE Connect notification to the band.
- AI tool → PC: a hook in the AI tool sends a KDE Connect notification when a task ends. A hook is a command the AI tool runs on its own at a set moment, such as when it finishes a reply.

## 1. Install

- PC (Windows): install KDE Connect from the Microsoft Store.
- Phone: in the Wi-Fi settings, change the IP from DHCP to static, then install KDE Connect from the Play Store (Android) or the App Store (iPhone).

Keep the PC and phone on the same Wi-Fi network. KDE Connect only connects when both are on the same network.

## 2. Pair

Open KDE Connect on both the PC and the phone and pair them: request on one side, accept on the other.

## 3. Plugins

KDE Connect splits its features into plugins. Turn on the notification plugins at both ends.

- PC: KDE Connect → click the paired device → plugin settings → check "Send notifications"
- Phone: KDE Connect app → plugin settings → turn on "Receive notifications"

## 4. Band (watch) app

The band only shows notifications from apps you allow. Add KDE Connect to that list.

- Band app → notification settings → app notifications → manage apps → check KDE Connect

I use a Mi Band, so these menus are from its app. Other bands and watches may name things differently.

## 5. Hook the AI tool

At this point a PC notification reaches the band through the phone. What is left is making the AI tool send one when it finishes.

I did not write the hook myself; I asked the AI tool. I use Claude Code, and I sent it this:

> Set it up so our computer sends notifications to my phone through KDE Connect.

Claude Code asked whether to add a hook to `~/.claude/settings.json` and added it when I said yes. The hook sends a notification in two cases, each starting with the name of the folder being worked on.

- Claude has finished a reply: "Done" and the start of the reply.
- Claude is waiting for a permission or an answer from me: "Needs you" and Claude Code's message.

Other AI tools work the same way if they can run a command when a task ends. Ask that tool the same thing: "Set it up so our computer sends notifications to my phone through KDE Connect." If you would rather set it up by hand, the actual configuration is at the end of this post under "Setting it up by hand".

## Test

Once everything is set, check two things.

1. Connection: in KDE Connect on the PC, click "Send ping". A ping is a short notification that checks the connection. If the band reacts, it works.
2. AI notification (if you added the hook): ask the AI tool to test the notification. If the band reacts, that works too.

## Things to know

- If the phone moves to another Wi-Fi network or mobile data, notifications stop.
- A notification goes out after every reply. Many short back-and-forth messages mean many buzzes.
- The start of each reply shows up on the phone and band screens as is. Keep that in mind if other people can see them.
- To turn it off for a while, set the environment variable `KDECONNECT_NOTIFY=0` or remove the hooks from `settings.json`.

If it still does not connect after all this, ask the AI you use and work through it together.

## Setting it up by hand

This is the configuration Claude Code made for me, with the device ID and paths replaced by placeholders. The message labels are in Korean in my copy; they are translated here.

`settings.json` gets two hooks. `Stop` runs when Claude finishes a reply. `Notification` runs when Claude is waiting for a permission (`permission_prompt`) or an answer to a question (`elicitation_dialog`). Both call the same script.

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

The script builds a message from what Claude Code passes in and sends it to the phone as a ping with the KDE Connect command-line tool (`kdeconnect-cli`). Messages are cut at 180 characters.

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

- Run `kdeconnect-cli -l` on the PC to get the device ID.
- The `CLI` path in the script is where the Microsoft Store version of KDE Connect puts the tool.
