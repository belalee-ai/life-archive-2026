# 2026 人生存档

12 岁的你，从一台 2008 年的家用电脑里发来一个弹窗。**「所以，现在的你，快乐吗？」**

[**打开 2026 人生存档**](https://2026life.belaleeai.com/)　·　[**免 Key 看 28 秒演示**](https://2026life.belaleeai.com/?demo=1)　·　[录屏与实拍](docs/filming.md)　·　[本地运行与发布](docs/development.md)

[![蓝天草地的桌面上，12 岁的你问「所以，现在的你，快乐吗？」。点图进入 2026 人生存档。](docs/screenshots/hello.jpg)](https://2026life.belaleeai.com/)

双击桌面正中的「给长大的我」，手机上点一下就好。选「开心」或「不太开心」，接下来的对话会从你的回答开始。

想聊自己的故事，点 **① 倾听**，填入你在 [MOSS 平台](https://platform.moss.cn/) 领取的 **API Key**，打开麦克风。想先看看效果，[免 Key 演示](https://2026life.belaleeai.com/?demo=1)会自动播放一段模拟对话，展示停顿、附和和插话。

## 「你拿回来的时间，现在花在哪里了？」

演示里，贝拉说自己辞了职，本想当健身教练，阴差阳错成了 AI 博主。聊到一半，她打断了 AI。屏幕上跳出这句追问。

| 聊到一半，随时插话 | 聊完了，把这一年刻成光盘 |
| :---: | :---: |
| [![MOSS 接住插话，问你把时间花在了哪里](docs/screenshots/talk.jpg)](docs/screenshots/talk.jpg) | [![光驱正在刻录，曲目表里写着辞职、健身教练和训练营](docs/screenshots/burn.jpg)](docs/screenshots/burn.jpg) |

用 **MOSS-Live 1.1** 实时聊天时，你也可以挑一张今年的照片给它看。想听点直接的，点 **② 毒舌**。聊得差不多了，点 **③ 灵魂**。你提到的几个瞬间会变成光盘上的曲目，一首接一首写进去。

## 光盘出仓，挑一张封面

同一张海边的照片，放进旧电脑的窗口、打在针式打印纸上，或者变成 DOS 屏幕上的琥珀色像素。点图可以放大看。

| 窗口 | 打印纸 | DOS | 港风 |
| :---: | :---: | :---: | :---: |
| [![蓝色标题栏和彩色海边落日](docs/screenshots/window.jpg)](docs/screenshots/window.jpg) | [![两侧带孔的黑白打印纸](docs/screenshots/paper.jpg)](docs/screenshots/paper.jpg) | [![黑底琥珀色点阵字](docs/screenshots/dos.jpg)](docs/screenshots/dos.jpg) | [![红底米色像素画](docs/screenshots/hk.jpg)](docs/screenshots/hk.jpg) |

卡片上的字可以直接点开改。按「保存图片」，就能带走一张 **1800 × 2400 的 PNG**。点「展开完整报告」，还可以读到你反复提起的事、没说出口的想法，以及给 2027 年的三个小实验。

<details>
<summary>完整报告里有哪六节？</summary>

1. 你今年的底色
2. 你反复说到的事
3. 你心里没说出口的
4. 你在怕什么，又在要什么
5. 你的力气从哪来，又漏在哪
6. 给 2027 的三个小实验

[生成报告的提示词](public/prompts.js)要求 MOSS 引用你说过的原话，推测以「我猜」开头。哪一句说得准，由你判断。

</details>

## 开始前的小提示

- **浏览器**　建议用 Chrome 或 Edge。Safari 能语音聊天，想展示摄像头画面时，点「让它看看」发送一帧截图。
- **隐私**　网站通过 Cloudflare Worker 把你的 Key 交给 MOSS 验证。勾选「记住」后，浏览器会保存 Key。MOSS 会收到实时语音、开启的摄像头画面和你分享的照片。本站不会把这些内容上传到 R2。
- **录屏**　[贝拉实拍模式](https://2026life.belaleeai.com/?preset=bela)配有预设台词和示例卡，实时语音仍需自己的 Key。示例卡可以编辑、导出，不会覆盖你的个人存档。[查看按键和分镜](docs/filming.md) · [读口播稿](口播稿-修订版.md)

---

[李贝拉Bela](https://github.com/belalee-ai) 制作　·　[2026life.belaleeai.com](https://2026life.belaleeai.com/)
