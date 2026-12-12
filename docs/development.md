# 本地运行与发布

[返回首页](../README.md) · [录屏与实拍](filming.md) · [打开正式站](https://2026life.belaleeai.com/)

## 在电脑上运行

需要 Node.js 18 或更高版本。进入仓库根目录后执行以下命令。

```bash
npm install
npm start
```

打开 [localhost:8787](http://localhost:8787/) 看开场，或直接看[本地演示](http://localhost:8787/?demo=1)。建议使用 Chrome 或 Edge。Safari 可以语音聊天，使用摄像头时可点「让它看看」发送一帧画面。

本地调试可以在终端设置环境变量 `MOSS_API_KEY`，再运行 `npm start`。本地服务仅对来自本机的请求使用该 Key。公开站点的访客仍需各自填写。

## 代码从哪里读起

| 想改的地方 | 文件 |
| --- | --- |
| 复古桌面、窗口、对话框、存档卡 | [index.html](../public/index.html) · [style.css](../public/style.css) |
| 窗口管理、语音会话、实时状态、图像传输、卡片导出 | [app.js](../public/app.js) |
| 三种聊天模式、工具定义、实拍台词和示例卡 | [prompts.js](../public/prompts.js) |
| 16 kHz 麦克风采集和可打断的播放队列 | [worklets.js](../public/worklets.js) |
| 本地 Node 服务 | [server.mjs](../server.mjs) |
| 线上 Worker 和路由配置 | [worker/index.js](../worker/index.js) · [wrangler.toml](../wrangler.toml) |
| 光盘、印章、纸张、胶带、封面、图标和壁纸 | [public/assets](../public/assets/) |
| 电脑点阵字 Fusion Pixel（SIL OFL 1.1） | [字体说明](../public/fonts/README.txt) |
| 设计样稿与素材清单 | [design](../design/) · [开场小样](../design/hook-v2.html) |

设计样稿只在本地提供。启动服务后可以打开 [开场小样](http://localhost:8787/design/hook-v2.html)，其他样稿用同样的 `/design/文件名.html` 路径。素材原图目录 `design/assets-src/` 已在 Git 中忽略。

## 一段对话怎么变成存档卡

1. 页面用 MOSS-Live 1.1 建立会话，`session.scenario.preset` 设为 `cautious`，给停顿留出时间。收到 `response.audio.stop` 就清空本地播放队列，避免在用户插话后继续播放旧回答。
2. 支持视频编码的浏览器使用 VP8，每秒发送 2 帧摄像头画面，采用 tagged-v1 协议的 `0x05` 标记。照片也可作为单张图片发给 MOSS，引出对画面细节的追问。
3. 普通模式下，MOSS 调用 `save_archive_card` 生成卡片和报告。`moments` 字段里的每个片段都会变成刻录窗口里的一首「曲目」。导出卡片时，浏览器将文字和封面画成 1800 × 2400 的 PNG。
4. 卡片文字和报告会保存在当前浏览器。示例卡、预置台词和独立演示脚本见[录屏与实拍](filming.md)。

## 发布到 Cloudflare

推送或合并到本仓库的 `main` 分支后，Cloudflare Workers Builds 会在仓库根目录检查 Worker 和页面脚本，再按 [wrangler.toml](../wrangler.toml) 把 `life-archive-2026` 发布到 [2026life.belaleeai.com](https://2026life.belaleeai.com/)。其他分支不构建预览。主域名保留给个人官网。

可以在 GitHub 最近一次提交旁查看 Cloudflare 检查结果，或在 Cloudflare 控制台打开该 Worker 的构建记录，核对提交编号。构建通过后用[免 Key 演示](https://2026life.belaleeai.com/?demo=1)确认线上效果。R2 图片单独更新，见下文。

<details>
<summary>仅在需要手动补发时使用</summary>

在仓库根目录确认已切换到正确的提交，并核对 Cloudflare 账户后运行。

```bash
npx wrangler@4 login
npx wrangler@4 whoami
npx wrangler@4 deploy --dry-run
npx wrangler@4 deploy
```

</details>

`public/` 由 Workers Static Assets 提供。`worker/index.js` 处理 `/config.json` 和实时语音的 `/ws`。浏览器通过 WebSocket 子协议传递用户自己的 Key，Worker 将 Key 转交给 MOSS 验证。没有配置站长共享 Key。勾选记住后，Key 保存在该浏览器。语音、摄像头画面和用户分享的图片会传给 MOSS，本站不会把它们写入 R2。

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

发布后打开 [配置接口](https://2026life.belaleeai.com/config.json) 确认 `serverKey` 为 `false`，再使用[免 Key 演示](https://2026life.belaleeai.com/?demo=1)检查桌面和交互。真实语音测试需要自己的 MOSS Key 和麦克风授权。
