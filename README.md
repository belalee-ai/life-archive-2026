<p align="center">
  <strong>简体中文</strong> · <a href="./README.en.md">English</a>
</p>

<h1 align="center">
  <a href="https://2026life.belaleeai.com/"><img src="public/assets/icon-archive.png" width="36" align="absmiddle" alt="打开 2026 人生存档"></a> 2026 人生存档
</h1>

<p align="center">
  <strong>把 2008 年的家用电脑搬回浏览器——和 AI 语音聊聊这一年，把回忆刻成光盘，生成复古存档卡与年度回顾报告。</strong>
</p>

<p align="center">
  <a href="https://2026life.belaleeai.com/"><strong>打开在线版 ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="https://2026life.belaleeai.com/?demo=1"><img src="docs/screenshots/demo.png" width="104" align="absmiddle" alt="看 28 秒免密钥演示"></a>
  &nbsp;·&nbsp;
  <a href="#怎么开始玩">怎么开始玩</a>
  &nbsp;·&nbsp;
  <a href="#本地运行与部署">本地运行</a>
  &nbsp;·&nbsp;
  <a href="#更新记录">更新记录</a>
</p>

<p align="center">
  <a href="https://2026life.belaleeai.com/">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/screenshots/hello.jpg">
      <img src="docs/screenshots/preview.webp" width="100%" alt="点击进入 2026 人生存档。12 岁的你从旧电脑里问「现在的你，快乐吗？」聊完后，AI 把你讲的故事刻成一张虚拟光盘。">
    </picture>
  </a>
</p>

---

## 你会经历什么

| 实时语音深聊（可随时插话） | 把 2026 刻成一张光盘 |
| :---: | :---: |
| ![2008 复古桌面上的实时语音深聊界面与像素声波](docs/screenshots/talk.jpg) | ![光驱刻录你的年度曲目并弹出复古存档卡](docs/screenshots/burn.jpg) |
| 支持 **倾听 / 毒舌 / 灵魂** 三种节奏自动切换：先接住你的情绪，发现自我设限时征得同意再追问；支持开摄像头或发一张今年的照片给 AI 看。 | 聊完后，AI 会从你亲口说过的话里提炼今年瞬间，逐条刻进虚拟光盘，并生成 **6 节深度年度报告** 和可编辑的 **1800 × 2400 高清存档卡**。 |

### 四款复古存档卡，随时切换保存

<p align="center">
  <a href="docs/screenshots/window.jpg"><img src="docs/screenshots/window.jpg" width="23.5%" alt="经典电脑窗口风格的存档卡"></a>
  <a href="docs/screenshots/paper.jpg"><img src="docs/screenshots/paper.jpg" width="23.5%" alt="黑白针式打印纸风格的存档卡"></a>
  <a href="docs/screenshots/dos.jpg"><img src="docs/screenshots/dos.jpg" width="23.5%" alt="琥珀色 DOS 屏幕风格的存档卡"></a>
  <a href="docs/screenshots/hk.jpg"><img src="docs/screenshots/hk.jpg" width="23.5%" alt="红色港风像素存档卡"></a>
</p>

- **经典窗口 / 针式打印纸 / 琥珀 DOS / 港风像素** 四套视觉皮肤，卡片里的文字都可以直接点击修改。
- 点击「保存图片」导出 `1800 × 2400`（3:4）高清 PNG；点「展开完整报告」可查看引用你原话的 6 节年度回顾。

---

## 怎么开始玩

### 方式一：先免密钥看 28 秒演示（零门槛）
直接打开 **[免密钥演示 ↗](https://2026life.belaleeai.com/?demo=1)**，无需填写 API Key，完整体验「旧电脑开机 → 语音静候与插话响应 → 刻录光盘」。

### 方式二：用自己的 Key 开启真实语音对话（BYOK）
1. 在 [MOSS 开放平台](https://platform.moss.cn/) 申请一个 **MOSS-Live 1.1** API Key（请以平台最新免费额度或计费说明为准）。
2. 使用 **Chrome 或 Edge** 打开 [2026life.belaleeai.com](https://2026life.belaleeai.com/)，桌面双击「**给长大的我**」（手机单击）。
3. 填入你的 API Key 并授予麦克风权限，即可开聊。

> **浏览器提示**：推荐使用桌面 Chrome / Edge。Safari 可正常语音对话，但摄像头不会持续推流，点击「让它看看」会发送当前一帧照片。

<details>
<summary><strong>常用快捷网址与键盘快捷键</strong></summary>

| 入口 / 按键 | 作用 |
| :--- | :--- |
| `?demo=1` | 免密钥离线演示完整对话与刻盘动效 |
| `?stage=work` | 跳过开机动画，直接进入主窗口 |
| `?name=25 岁的我&age=25` | 自定义开机称呼与年龄 |
| `?card=win\|print\|dos\|hk` | 指定存档卡默认风格 |
| `空格` / `C` / `P` | 开关麦克风 / 开关摄像头 / 发送照片 |
| `1` `2` `3` / `R` / `S` | 切换三种聊天模式 / 重新开机 / 保存存档卡 |

更多博主实拍参数与预置快捷方式见 [录屏与实拍指南](docs/filming.md)。

</details>

---

## 本地运行与部署

### 一句话让 AI 助手帮你启动
把下面这段话发给能运行终端的 AI 编程助手（Claude Code、Codex、Cursor、Antigravity、Gemini CLI 等）：

```text
请帮我在本地运行 2026 人生存档（https://github.com/belalee-ai/life-archive-2026）。
先检查 Node.js >= 18，克隆仓库并执行 npm install 与 npm start，
确认 http://localhost:8787/?demo=1 能正常打开后，把本地访问地址告诉我。
```

### 手动终端运行
需要 **Node.js 18+**。在仓库根目录执行：

```bash
git clone https://github.com/belalee-ai/life-archive-2026.git
cd life-archive-2026
npm install
npm start
```

启动后在浏览器访问 `http://localhost:8787/`（或免密钥演示 `http://localhost:8787/?demo=1`）。若本地调试不想反复填 Key，可用 `MOSS_API_KEY=你的Key npm start`（仅对 `localhost` 生效）。

<details>
<summary><strong>目录结构与 Cloudflare Workers 部署说明</strong></summary>

- `public/`：2008 复古桌面前端、窗口管理、语音采集/播放 Worklet 与存档卡导出
- `server.mjs`：本地 Node.js 静态服务与 WebSocket 转发
- `worker/index.js` + `wrangler.toml`：Cloudflare Workers 正式站入口（推送至 `main` 自动部署）
- 详细代码导读、Cloudflare Workers 部署及 R2 公共图同步步骤见 [docs/development.md](docs/development.md)。

</details>

---

## 隐私与使用边界

- **BYOK 密钥直传不落盘**：本站没有站长共享 Key。你填写的 Key 仅由 Cloudflare Worker 在握手时透传给 MOSS，不记录日志、不写入服务端存储；勾选「记住」时只保存在你当前浏览器。
- **数据归属**：语音、摄像头画面与发送的照片实时传输给 MOSS 用于生成回复；生成的存档卡文字与年度报告仅保存在你的浏览器本地，不会上传到本站服务器。
- **开源字体**：点阵界面使用 Fusion Pixel（SIL OFL 1.1），说明见 [public/fonts/README.txt](public/fonts/README.txt)。

---

## 更新记录

- **2026-12-14**：完善中英文双语 README，补全实机对话与刻盘截图、上手指引、快捷键及开发文档入口。
- **2026-12-13**：新增实录动图预览（`preview.webp`）与四款复古存档卡实拍展示。
- **2026-12-12**：上线正式域名 `2026life.belaleeai.com`，接入 Cloudflare Workers 自动构建与 R2 静态图 CDN 回退。
- **2026-12-11**：支持「倾听 → 毒舌 → 灵魂」自动节奏切换，优化 Worker 直通与通话断线自动重连（最多重试 3 次）。
