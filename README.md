# 2026 人生存档

用 **MOSS-Live 1.1** 实时语音，和 AI 认真聊一聊你的 2026，聊完生成一张《2026 人生存档卡》。

界面是一台 2008 年的家用电脑：蓝色标题栏的窗口、点阵宋体、开机亮线、任务栏时钟和「日期和时间」倒计时。每个窗口都是能点的系统对话框，比如「现在的你，快乐吗？」可以点「开心 / 不开心」。

BYOK：每个人填自己在 [platform.moss.cn](https://platform.moss.cn/) 领的 API Key 即可使用（MOSS-Live 1.1 限免至 12 月 20 日）。

## 本地运行

```bash
npm install
npm start            # → http://localhost:8787
```

不想每次填 Key：`MOSS_API_KEY=你的key npm start`（只对 localhost 生效）。

> 请用 Chrome / Edge。Safari 能聊天，但摄像头不会连续推流，只在点「让它看看」时发一张截图。

## 发布

代码放在 GitHub，网页用 Cloudflare Workers 托管（免费）。GitHub Pages 只能放静态页面，跑不了语音需要的 WebSocket 转发，所以不用 Pages。

```bash
npx wrangler deploy
```

也可以在 Cloudflare 后台把 Worker 连接到这个 GitHub 仓库，之后每次推送自动部署。

`worker/index.js` 负责静态页面 + WebSocket 透传：浏览器不能在 WebSocket 握手里带 `Authorization` 头，所以由它把用户自己的 Key 放进上游握手头。Key 不落盘、不记录。`server.mjs` 是同样功能的 Node 版本（本地或自己的服务器）。

## 五幕

1. **开机 + 开场**：黑屏亮线展开 → 1.9s 自动弹出「你好呀，30 岁的我。」→ 点 [你好呀] 才弹出「12 岁以为 30 岁什么都有了——现在的你，快乐吗？」→ 点 [开心] / [不开心] 才弹出 [ 打开 2026 人生存档 ]。三个窗口层层叠在桌面上都保留着；选的答案会带进 MOSS 的第一句话。
2. **主窗口**：工具栏上的三种模式「① 倾听 ② 毒舌 ③ 灵魂」（对应开始深挖 / 中场暂停 / 收尾存档）；接话策略是「深夜倾听 · 谨慎接话」（`session.scenario.preset: "cautious"`，界面上不显示）。
3. **实时对话**：白纸大字字幕 + 状态栏里的像素格子声波（上绿是你，下橙是 MOSS）；右上角黄色气泡状态标：`静候思考中（未抢话）2.6s` / `边说边听中` / `听到附和 · 不断流` / `⚡ 已接住插话`。收到 `response.audio.stop` 立刻清空本地播放队列。
4. **摄像头 / 照片**：VP8 编码 2fps 推流（tagged-v1 协议 `0x05`），照片同时附一张图触发主动开口；「定格」存成存档卡封面。
5. **把 2026 刻成一张光盘**：确认 → 光驱刻录（曲目 = MOSS 从你亲口说过的话里提炼的今年瞬间，`save_archive_card.moments`）→ 刻录完成、出仓 → 存档卡像唱片内页一样升起 → MOSS 语音收尾，字幕一个字一个字打出来（带打字声），说到哪一块卡片上哪一块亮起 → 盖章「ARCHIVED 2026.12」。存档卡有四种样式（窗口 / 打印纸 / DOS / 港风，用户可选，`?card=win|print|dos|hk`），全部用电脑点阵字（`public/fonts/` 的 Fusion Pixel，OFL 开源协议）；卡片文字可直接点击修改，「保存图片」导出 1800×2400（3:4）PNG。「展开完整报告」打开一份 6 节的长分析（今年的底色 / 反复说到的事 / 没说出口的 / 怕什么要什么 / 力气从哪来 / 给 2027 的三个小实验），每条都引用用户原话，推测以“我猜”开头。

## 实拍快捷方式

| 操作 | 作用 |
| --- | --- |
| `?preset=bela` | 博主模式：「30 岁的我」、日期 2026.12.14、还剩 18 天、预置存档卡 |
| `Alt + D` | 直接预览贝拉预置《2026 人生存档卡》 |
| `Alt + E` | 不连 MOSS，完整预演一遍收尾刻录动效（贝拉预置内容） |
| `?demo=1` | 不需要 Key 的离线演示：静候计时 → 附和 → ⚡ 插话 |
| `?stage=work` | 跳过开场，直接进主窗口 |
| `?name=25 岁的我&age=25` | 自定义开场称呼 |
| `1` `2` `3` / `Y` `N` / `Enter` / `Esc` | 预设 / 开心不开心 / 默认按钮 / 关闭窗口 |
| `空格` `C` `P` `R` `S` | 麦克风 / 摄像头 / 选照片 / 重新开机 / 保存存档卡 |

设置窗口里可以关掉显示器扫描线。

## 文件

- `public/index.html` `style.css` — 2008 桌面、窗口、对话框、存档卡
- `public/app.js` — 窗口管理、MOSS-Live 协议客户端、状态标、视觉推流、存档卡导出
- `public/prompts.js` — 三种预设提示词与卡片工具定义
- `public/worklets.js` — 16k 麦克风采集 / 可秒停的播放队列
- `server.mjs` — 本地 / Node 版；`worker/index.js` + `wrangler.toml` — Cloudflare 版
- `public/assets/` — 光盘、印章、纸张、胶带、封面、图标、壁纸等图片（原图在 `design/assets-src/`）
- `design/` — 视觉方向样稿与素材清单（不参与部署；本地可在 `/design/xxx.html` 预览）
