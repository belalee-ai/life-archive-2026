# 2026 人生存档

用 **MOSS-Live 1.1** 实时语音，和 AI 认真聊一聊你的 2026，聊完生成一张《2026 人生存档卡》。

界面是一台 2008 年的家用电脑：蓝色标题栏的窗口、像素电脑字体（Fusion Pixel）、开机亮线、任务栏时钟和「日期和时间」倒计时。每个窗口都是能点的系统对话框，比如「现在的你，快乐吗？」可以点「开心 / 不太开心」。

李贝拉Bela 制作 · [打开 2026 人生存档](https://2026life.belaleeai.com/) · [免 Key 演示](https://2026life.belaleeai.com/?demo=1)

语音深聊需要填入自己在 [MOSS 平台](https://platform.moss.cn/) 领取的 API Key。服务的可用性与费用以该平台为准。

## 本地运行

```bash
npm install
npm start            # → http://localhost:8787
```

不想每次填 Key：`MOSS_API_KEY=你的key npm start`（只对 localhost 生效）。

> 请用 Chrome / Edge。Safari 能聊天，但摄像头不会连续推流，只在点「让它看看」时发一张截图。

## 发布与维护

正式入口为 [2026life.belaleeai.com](https://2026life.belaleeai.com/)。`wrangler.toml` 将这个子域名直接连接到 Workers Free 上的 `life-archive-2026`，由 Cloudflare 管理 DNS 与 HTTPS。主域名保留给个人官网。未开启 workers.dev、预览域名或自动构建。

在仓库根目录更新到需要发布的 `main` 版本，确认当前 Cloudflare 账户管理 `belaleeai.com`，再执行以下命令。只推送 GitHub 不会触发上线。

```bash
npx wrangler@4 login
npx wrangler@4 whoami
npx wrangler@4 deploy --dry-run
npx wrangler@4 deploy
```

`public/` 由 Workers Static Assets 提供。`worker/index.js` 处理 `/config.json` 和实时语音的 `/ws`。浏览器通过 WebSocket 子协议传递用户自己的 Key，Worker 只用于向 MOSS 鉴权。没有配置站长共享 Key。勾选记住后，Key 保存在该浏览器。语音、摄像头画面和用户分享的图片会传给 MOSS，本站不会把它们写入 R2。

### 更新公开图片

只有两张壁纸、光盘和光驱插图通过 [CDN](https://cdn.belaleeai.com/life-archive-2026/wallpaper-meadow.jpg) 加载。线上加载出错或等待超过 4.5 秒会改用站内副本。本地开发直接用 `public/assets/`。字体、导出用的封面和代码留在站内。无需给 Worker 绑定 R2 写权限。

替换这四张图时，先更新 `public/assets/`，再从项目根目录同步到 R2 Standard 公开桶。缓存时间为一天。同名图片需要立即刷新时，可在 Cloudflare 按文件 URL 清除缓存。请勿把私人文件放入该桶。

```bash
for file in wallpaper-meadow.jpg wallpaper.jpg cd-disc.png drive.png; do
  case "$file" in *.jpg) mime=image/jpeg ;; *.png) mime=image/png ;; esac
  npx wrangler@4 r2 object put "belaleeai-public/life-archive-2026/$file" --remote \
    --file "public/assets/$file" --content-type "$mime" --cache-control "public, max-age=86400" || break
done
```

发布后打开 [配置接口](https://2026life.belaleeai.com/config.json) 确认 `serverKey` 为 `false`，再使用上方免 Key 演示检查桌面和交互。真实语音测试需要自己的 MOSS Key 和麦克风授权。

## 五幕

1. **开机 + 开场**：黑屏亮线展开 → 安静的桌面正中只有一个文件「给 30 岁的我」（没填年龄时是「给长大的我」）→ 双击（手机单击）后停 0.85 秒，「终 于 见 到 你 了」一个字一个窗口踩着节拍弹出，停两格，再弹「3 0 岁 的 我」，最后的“我”大一号、红色 → 四个对话框依次叠上来，字一个一个打出来：「我是 12 岁的你。那时候以为，30 岁什么都有了。」→「所以，现在的你，快乐吗？」[开心] / [不太开心] →（接住你的一句）→「这一年，我们一起把它存个档吧。」[打开 2026 人生存档]。大字每弹出一个字响一下打字声（和对话框打字同一个声音），此外只有鼠标咔哒和对话框提示音，没有配乐（后期自己配）；大字每 0.4 秒一个（150 BPM 八分音符），方便后期对拍。选的答案会带进 MOSS 的第一句话。小样在 `design/hook-v2.html`。
2. **主窗口**：工具栏上的三种模式「① 倾听 ② 毒舌 ③ 灵魂」（对应开始深挖 / 中场暂停 / 收尾存档）；接话策略是「深夜倾听 · 谨慎接话」（`session.scenario.preset: "cautious"`，界面上不显示）。
3. **实时对话**：白纸大字字幕 + 状态栏里的像素格子声波（上绿是你，下橙是 MOSS）；右上角黄色气泡状态标：`静候思考中（未抢话）2.6s` / `边说边听中` / `听到附和 · 不断流` / `⚡ 已接住插话`。收到 `response.audio.stop` 立刻清空本地播放队列。
4. **摄像头 / 照片**：VP8 编码 2fps 推流（tagged-v1 协议 `0x05`），照片同时附一张图触发主动开口；「定格」存成存档卡封面。
5. **把 2026 刻成一张光盘**：确认 → 光驱刻录（曲目 = MOSS 从你亲口说过的话里提炼的今年瞬间，`save_archive_card.moments`）→ 刻录完成、出仓 → 存档卡像唱片内页一样升起 → MOSS 语音收尾，字幕一个字一个字打出来（带打字声），说到哪一块卡片上哪一块亮起 → 盖章「ARCHIVED 2026.12」。存档卡有四种样式（窗口 / 打印纸 / DOS / 港风，用户可选，`?card=win|print|dos|hk`），全部用电脑点阵字（`public/fonts/` 的 Fusion Pixel，OFL 开源协议）；卡片文字可直接点击修改，「保存图片」导出 1800×2400（3:4）PNG。「展开完整报告」打开一份 6 节的长分析（今年的底色 / 反复说到的事 / 没说出口的 / 怕什么要什么 / 力气从哪来 / 给 2027 的三个小实验），每条都引用用户原话，推测以“我猜”开头。

## 实拍快捷方式

| 操作 | 作用 |
| --- | --- |
| （默认，勾选“自动切换”） | 大家用的版本：MOSS 按“先理解、再挑战、最后落地”的节奏自己切。说出过真实感受、并出现矛盾 / 反复提起 / 回避 / 自我设限时，先问“我能说一句可能不太好听的吗？”，同意后切毒舌（约 6 轮还没信号就挑最明显的主题）；被反驳就切回倾听；之后主动要一张照片（打开照片窗口，整场一次）；说出领悟、聊够了或想结束时，问“要不要给 2026 存个档？”，同意后切灵魂。情绪明显低落时不切毒舌。 |
| `?preset=bela` | 博主实拍模式：「30 岁的我」、日期 2026.12.14、还剩 18 天。照着口播走：接通后 MOSS 一字不差念开场问题；按 2 念毒舌那段；按 4 问要一张今年印象最深刻的照片；开摄像头后 MOSS 完全看实时画面自己聊（不给预设）；按 3 刻光盘、弹出预置存档卡和报告、念收尾。MOSS 不用工具、不自己切模式。详见 `口播稿-修订版.md` |
| `Alt + D` | 直接预览贝拉预置《2026 人生存档卡》 |
| `Alt + E` | 不连 MOSS，完整预演一遍收尾刻录动效（贝拉预置内容） |
| `?demo=1` | 不需要 Key 的离线演示：静候计时 → 附和 → ⚡ 插话 |
| `?stage=work` | 跳过开场，直接进主窗口 |
| `?name=25 岁的我&age=25` | 自定义开场称呼 |
| `1` `2` `3` / `Y` `N` / `Enter` / `Esc` | 预设 / 开心 / 不太开心 / 默认按钮 / 关闭窗口 |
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
