# Apple ID Automation — 项目上下文文档

> **用途**：新开会话 / 新协作者快速了解本项目。  
> **仓库**：独立项目；浏览器风险探针由 ChromeTest 提供 gate 能力。  
> **本地路径**：`/Users/yu/Apple-AutoMation` 或当前隔离 worktree  
> **目标系统**：macOS 15 Sequoia

---

## 1. 项目目标

自动化完成以下流程（测试/运维场景）：

| 阶段 | 方式 | 人工介入 |
|------|------|----------|
| Mac 系统设置登录 Apple ID | AppleScript GUI + Swift AX helper | **手机 SMS 验证码** |
| 等待 Mac 登录完成 | 轮询 + 可选 Enter 确认 | 验证码输入后等待 |
| Chrome 打开 account.apple.com | Chrome CDP + 独立 Profile + 拟人输入 | — |
| 浏览器 2FA | macOS FollowUpUI 弹窗 actor：先 Allow、再稳定读码、再填网页 | 需 Mac 已登录同账号 |
| 登录后保留页面 | Chrome 页面停留，供后续单独测试采集 | — |

Firefox/BiDi 仍保留为历史 fallback，但不是默认路线。

---

## 2. 技术选型

| 层级 | 选型 | 原因 |
|------|------|------|
| 浏览器 | **Google Chrome** 独立 Profile | 与用户新路线一致，CDP 可控性更强 |
| 协议 | **Chrome DevTools Protocol** | target/session/DOM/input 能拆分测试，便于诊断 |
| 账号业务流 | `apple-account-flow.js` | 浏览器无关，Chrome/Firefox adapter 可替换 |
| Chrome adapter | `chrome-account-adapter.js` + `chrome-cdp/*` | CDP launch/client/target/DOM/input 分层 |
| Mac 2FA | `mac-2fa/state.js` + `mac-2fa/actor.js` | 明确状态机，禁止 Allow 前读码和旧码复用 |
| 系统设置填表 | AppleScript + System Events + Swift AX | 必须控制原生 UI |
| 探针门禁 | `probe-gate.js` + ChromeTest | 正式运行前可阻断高风险自动化信号 |
| Node 依赖 | 无 npm 第三方包 | 原生 WebSocket、`child_process` |
| 安装 | 不强依赖 Homebrew | Node 用 nodejs.org 官方包；Chrome 手动安装 |

---

## 3. 目录结构

```
Apple-AutoMation/
├── install.sh
├── run.sh
├── package.json
├── .env.example
├── docs/
│   ├── PROJECT.md
│   └── superpowers/
├── scripts/
│   ├── apple-id-full-flow.mjs
│   ├── setup-environment.mjs
│   ├── check-environment.mjs
│   ├── bootstrap-macos.sh
│   ├── build-release.mjs
│   ├── apple-2fa-wait.scpt
│   ├── mac-settings-apple-login.applescript
│   └── lib/
│       ├── browser-engine.js
│       ├── account-browser-flow.js
│       ├── apple-account-flow.js
│       ├── chrome-account-adapter.js
│       ├── chrome-cdp/
│       ├── mac-2fa/
│       ├── probe-gate.js
│       ├── bidi-client.js                  # Firefox fallback
│       ├── human-input-bidi.js             # Firefox fallback
│       ├── mac-settings-login.js
│       ├── env-setup.js
│       └── report.js
└── dist/
```

---

## 4. 运行流程

```
./run.sh --skip-mac
  → bootstrap（确保 Node 18+）
  → setup-environment（默认检查 Chrome、辅助功能、自动化权限）
  → preflight-2fa-permissions
  → apple-id-full-flow.mjs --skip-setup --skip-mac
  → BROWSER_ENGINE 默认为 chrome
  → launchChrome --remote-debugging-port=0 --user-data-dir=./data/chrome-apple-automation
  → ChromeCdpClient → Target attach
  → 可选 probe-gate（PROBE_BASE + PROBE_SESSION_ID）
  → apple-account-flow 业务步骤
  → mac-2fa actor：旧码快照/清理 → Allow → 严格格式稳定读码 → 关闭弹窗
  → Chrome adapter 填入网页 2FA
  → 登录成功后断开 CDP client，但保留 Chrome 页面
  → 后续姓名/生日采集另行在该页面测试
```

完整 `./run.sh` 会先执行 Mac 系统设置登录，再执行同一 Chrome/CDP 浏览器阶段。

---

## 5. 配置

`.env.example` 已同步 Chrome 默认配置：

```bash
BROWSER_ENGINE=chrome
CHROME_EXECUTABLE=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome
CHROME_PROFILE_DIR=./data/chrome-apple-automation
PROBE_BASE=http://127.0.0.1:8787
PROBE_SESSION_ID=your-session-id
```

临时回退 Firefox：

```bash
BROWSER_ENGINE=firefox
FIREFOX_EXECUTABLE=/Applications/Firefox.app/Contents/MacOS/firefox
FIREFOX_PROFILE_DIR=./data/firefox-apple-automation
```

---

## 6. 验证

Chrome 新路线当前验收范围是登录和 2FA。成功后浏览器会保留在当前页面，后续采集功能单独测试和迁移。

```bash
npm run test:chrome-cdp
RUN_CHROME_SMOKE=1 npm run test:chrome-smoke
./run.sh --skip-mac
```

`test:chrome-cdp` 不启动真实浏览器；`test:chrome-smoke` 只有设置 `RUN_CHROME_SMOKE=1` 才会启动 Chrome。

---

## 7. 常见问题

| 现象 | 处理 |
|------|------|
| 未检测到 Chrome | 安装 Google Chrome，或设置 `CHROME_EXECUTABLE` |
| Chrome CDP smoke 超时 | 检查 Chrome 是否能在当前用户会话打开，删除损坏的 `CHROME_PROFILE_DIR` 后重试 |
| 允许按钮点不到 | 检查辅助功能/自动化权限；actor 会先 Return、AppleScript、cliclick、CG click，再等待手动 |
| 读到旧验证码 | 状态机会拒绝 Allow 前旧码；若仍发生，保留 `data/reports/*/screenshots` 排查 |
| 网页 2FA 填入失败 | 确认 macOS 验证码弹窗已关闭；Chrome adapter 会先点击输入框再 CDP 输入 |
| Probe gate BLOCK | 查看 ChromeTest dashboard，处理 webdriver/行为/指纹风险后重跑 |

---

## 8. 发布与分发

`build-release.mjs` 必须包含所有 `scripts/lib` 新依赖，特别是 `chrome-cdp/`、`mac-2fa/`、`probe-gate.js`。

```bash
npm run package
npm run release
```

---

## 9. 关键入口文件速查

| 需求 | 文件 |
|------|------|
| 改总流程 | `scripts/apple-id-full-flow.mjs` |
| 改浏览器引擎配置 | `scripts/lib/browser-engine.js` |
| 改 Chrome CDP 基础层 | `scripts/lib/chrome-cdp/` |
| 改浏览器业务流程 | `scripts/lib/apple-account-flow.js` |
| 改 Chrome 页面适配 | `scripts/lib/chrome-account-adapter.js` |
| 改 2FA 状态机 | `scripts/lib/mac-2fa/state.js` |
| 改 2FA 编排 | `scripts/lib/mac-2fa/actor.js` |
| 改系统设置登录 | `scripts/mac-settings-apple-login.applescript` |
| 改安装/环境 | `scripts/lib/env-setup.js`, `install.sh` |
| 改打包/发布 | `scripts/build-release.mjs` |

*最后更新：2026-07-08，Chrome CDP 默认路线。*
