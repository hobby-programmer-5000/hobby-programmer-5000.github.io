# AI 작업이 끝나면 밴드로 알림 받기: KDE Connect로 PC 알림을 폰과 밴드에 보내기

AI 도구를 여러 개 같이 쓰다 보니 기다리는 시간이 꽤 길어졌다. 이 창에서 진행 상황을 보고, 저 창이 끝났는지 확인하고, 다시 처음 창으로 돌아오는 식이었다. 그 사이에 할 수 있는 일이 있었는데 화면만 보다가 놓친 적이 많았다.

그래서 방식을 바꿨다. AI가 작업하는 동안 나는 내 일을 하고, 밴드에 알림이 오면 그때 확인한다. 그러려면 PC에서 생긴 알림이 손목까지 와야 했다.

이 글은 그 설정 과정을 정리한 것이다. X에 스레드로 먼저 올렸던 내용을 글로 다시 묶었고, 단계별 스크린샷은 [원문 스레드](https://x.com/meme_n_chaos/status/2131073781259198784)에 있다.

## 구성

알림은 PC → 폰 → 밴드(워치) 순서로 간다.

- PC → 폰: KDE Connect가 PC 알림을 폰으로 보낸다.
- 폰 → 밴드: 밴드 앱이 폰에 뜬 KDE Connect 알림을 밴드로 넘긴다.
- AI 도구 → PC: AI 도구에 훅을 걸어, 작업이 끝나면 KDE Connect로 알림을 보내게 한다. 훅은 AI 도구가 정해진 때(예: 답을 마쳤을 때) 자동으로 실행하는 명령이다.

## 1. 설치

- PC(Windows): Microsoft Store에서 KDE Connect를 설치한다.
- 폰: 와이파이 설정에서 IP를 DHCP에서 고정으로 바꾼 다음, Play Store(Android)나 App Store(iPhone)에서 KDE Connect를 설치한다.

PC와 폰은 같은 와이파이에 연결해 둔다. KDE Connect는 둘이 같은 네트워크에 있을 때만 연결된다.

## 2. 페어링

PC와 폰 양쪽에서 KDE Connect를 연 뒤 페어링한다. 한쪽에서 요청하고 다른 쪽에서 수락하면 된다.

## 3. 플러그인

KDE Connect는 기능이 플러그인 단위로 나뉘어 있다. 알림 관련 플러그인을 양쪽에서 켠다.

- PC: KDE Connect → 연결된 기기 클릭 → 플러그인 설정 → '알림 보내기' 체크
- 폰: KDE Connect 앱 → 플러그인 설정 → '알림 받기' 켜기

## 4. 밴드(워치) 앱 설정

밴드는 폰 알림 중에서 허용한 앱의 알림만 받는다. KDE Connect를 그 목록에 넣는다.

- 밴드(워치) 앱 → 알림 설정 → 앱 알림 → 앱 관리 → KDE Connect 체크

내가 쓰는 건 미밴드라 그 앱 기준이다. 다른 밴드나 워치는 메뉴 이름이 다를 수 있다.

## 5. AI 도구에 훅 걸기

여기까지 하면 PC 알림이 폰을 거쳐 밴드까지 간다. 남은 건 AI 도구가 일을 마쳤을 때 알림을 보내게 하는 것이다.

훅은 직접 짜지 않고 AI 도구에 맡겼다. 내가 쓰는 Claude Code에 이렇게 요청했다.

> KDE Connect로 우리 컴퓨터에서 폰으로 알림가게 설정해줘

Claude Code는 `~/.claude/settings.json`에 훅을 추가할지 물었고, 설정해 달라고 하자 바로 반영했다. 이렇게 걸린 훅은 두 경우에 알림을 보낸다. 알림 맨 앞에는 작업 중인 폴더 이름이 붙는다.

- Claude가 답을 마쳤을 때: '답변 완료'와 함께 답의 앞부분이 뜬다.
- Claude가 권한 허락이나 내 대답을 기다릴 때: '확인 필요'와 함께 Claude Code의 안내 문구가 뜬다.

다른 AI 도구도 작업이 끝날 때 명령을 실행하는 기능이 있으면 같은 방식으로 할 수 있다. 그 도구에도 "KDE Connect로 우리 컴퓨터에서 폰으로 알림가게 설정해줘"라고 요청해 보면 된다. 손으로 직접 설정하고 싶다면 글 끝의 '직접 설정하려면'에 실제 설정을 적어 두었다.

## 테스트

설정이 끝나면 두 가지를 확인한다.

1. 연결 테스트: PC의 KDE Connect에서 '핑 보내기'를 누른다. 핑은 연결을 확인하는 짧은 알림이다. 밴드가 반응하면 성공이다.
2. AI 알림 테스트(훅을 건 경우): AI 도구에 알림 테스트를 요청한다. 밴드가 반응하면 역시 성공이다.

## 알아 둘 점

- 폰이 다른 와이파이나 모바일 데이터로 넘어가면 알림이 오지 않는다.
- 답이 끝날 때마다 알림이 간다. 짧은 질문을 자주 주고받으면 밴드도 그만큼 자주 울린다.
- 답의 앞부분이 그대로 폰과 밴드 화면에 뜬다. 다른 사람이 볼 수 있는 자리라면 이 점을 생각해 두자.
- 잠시 끄고 싶으면 환경변수 `KDECONNECT_NOTIFY=0`을 주거나, `settings.json`에서 훅을 지우면 된다.

이대로 했는데도 연동이 안 되면 쓰고 있는 AI에게 물어보면서 진행하면 된다.

## 직접 설정하려면

Claude Code가 만들어 준 설정을 그대로 옮겼다. 기기 ID와 경로만 자리표시자로 바꿨다.

`settings.json`에는 훅 두 개가 들어간다. `Stop`은 답을 마쳤을 때, `Notification`은 권한 허락(`permission_prompt`)이나 질문에 대한 대답(`elicitation_dialog`)을 기다릴 때 실행된다. 둘 다 같은 스크립트를 부른다.

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node \"C:/Users/<사용자>/.claude/hooks/kdeconnect-notify.js\"",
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
            "command": "node \"C:/Users/<사용자>/.claude/hooks/kdeconnect-notify.js\"",
            "timeout": 10,
            "async": true
          }
        ]
      }
    ]
  }
}
```

스크립트는 Claude Code가 넘겨준 정보로 메시지를 만들고, KDE Connect 명령줄 도구(`kdeconnect-cli`)로 폰에 핑을 보낸다. 메시지는 180자에서 자른다.

```js
// kdeconnect-notify.js
const { spawnSync } = require("child_process");
const path = require("path");

const DEVICE_ID = process.env.KDECONNECT_DEVICE_ID || "<기기 ID>";
const CLI = "C:/Users/<사용자>/AppData/Local/Microsoft/WindowsApps/kdeconnect-cli.exe";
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
    msg = `${tag}확인 필요: ${input.message || "Claude가 기다리는 중"}`;
  } else {
    const last = (input.last_assistant_message || "").replace(/\s+/g, " ").trim();
    msg = last ? `${tag}답변 완료: ${last}` : `${tag}Claude 답변 완료`;
  }
  if (msg.length > MAX) msg = msg.slice(0, MAX - 1) + "…";

  spawnSync(CLI, ["-d", DEVICE_ID, "--ping-msg", msg], { timeout: 8000, windowsHide: true });
  process.exit(0);
});
```

- 기기 ID는 PC에서 `kdeconnect-cli -l`을 실행하면 나온다.
- 스크립트의 `CLI` 경로는 KDE Connect를 Microsoft Store로 설치했을 때 기준이다.
