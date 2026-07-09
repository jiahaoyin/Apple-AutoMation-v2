# Apple ID Automation (macOS)

在 **macOS 15 Sequoia** 上自动化完成 Apple ID 登录与信息采集：

1. **系统设置** → Apple Account 自动填表（手机验证码人工）
2. **Chrome CDP** → `account.apple.com` 登录、macOS 2FA 读码与填入
3. 登录完成后**保留 Chrome 页面**，后续采集在该页面单独测试

默认浏览器路线已切换为 **Google Chrome + Chrome DevTools Protocol (CDP)**。新路线当前只负责登录和 2FA，登录成功后保留浏览器页面，不自动关闭、不继续采集；Firefox/BiDi 仅作为历史 fallback，可通过 `BROWSER_ENGINE=firefox` 临时启用。

## 快速开始

```bash
./install.sh    # Node / Chrome / 辅助功能 / 自动化权限检测
./run.sh        # 终端输入账号密码 → 自动备份 .env → 执行完整流程
```

只测试浏览器登录/2FA 时，仍按旧习惯运行；成功后 Chrome 会停留在登录后的页面：

```bash
./run.sh --skip-mac
```

## 环境

- macOS 15（推荐）
- Node.js 18+（[nodejs.org](https://nodejs.org) 或 `install.sh` 下载官方包）
- Google Chrome（默认 CDP 浏览器）
- 终端「辅助功能」与「自动化」权限（`install.sh` 会引导）

## 关键配置

```bash
# 默认就是 chrome，可显式写入 .env
BROWSER_ENGINE=chrome
CHROME_EXECUTABLE=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome
CHROME_PROFILE_DIR=./data/chrome-apple-automation

# 可选：正式跑前接入 ChromeTest gate
PROBE_BASE=http://127.0.0.1:8787
PROBE_SESSION_ID=your-session-id
RUN_LOCAL_PROBE_GATE=0
CHROMETEST_DIR=/Users/yu/ChromeTest
GATE_MIN_SCORE=80
GATE_MIN_INTERACTION_SCORE=70

# 历史 fallback
# BROWSER_ENGINE=firefox
```

## 命令

| 命令 | 说明 |
|------|------|
| `./install.sh` | 环境安装与权限检测 |
| `./run.sh` | 完整流程 |
| `./run.sh --skip-mac` | 仅浏览器，默认 Chrome CDP |
| `./run.sh --skip-browser` | 仅系统设置 |
| `npm run check` | 环境自检 |
| `npm run test:chrome-cdp` | Chrome/CDP 与 2FA actor 单元验证 |
| `RUN_CHROME_SMOKE=1 npm run test:chrome-smoke` | 启动真实 Chrome 并验证 CDP 连接 |
| `npm run package` | 本地打包 `dist/`（保留 zip） |
| `npm run release` | patch+1 → 打包 → 上传 GitHub Releases → 清理本地 `dist/` |

## 文档

- **[docs/PROJECT.md](docs/PROJECT.md)** — 架构、文件说明、故障排查（新会话必读）
- **[docs/superpowers/specs/2026-07-08-chrome-cdp-2fa-redesign.md](docs/superpowers/specs/2026-07-08-chrome-cdp-2fa-redesign.md)** — Chrome/CDP + 2FA 重构设计
- **[docs/superpowers/plans/2026-07-08-chrome-cdp-2fa-implementation.md](docs/superpowers/plans/2026-07-08-chrome-cdp-2fa-implementation.md)** — 实施与验收计划

## 安全

- `.env` 含账号密码，**勿提交 git**
- `data/` 含 Chrome Profile 与报告，注意保管

## 版本

当前 `package.json` 版本即发布版本；`npm run release` 默认 patch +1 后上传 GitHub Releases。
