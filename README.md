# 采尔马特 · 山坡漫步

[在支持 WebGPU 的浏览器中试玩](https://qianqian466846954-creator.github.io/zermatt-demo/)

建议使用 iOS 26 或更高版本的 Safari，横屏进入山径。按住方向键移动，另一只手拖动画面环视。向前约 16 米首次触发穿梭，结束后可手动切换昼夜。桌面支持 WASD、鼠标环视、M 静音、T 切换昼夜和 R 重开。

## 运行

使用 Node.js 24 及 npm。在项目根目录依次执行以下命令。

```sh
npm ci
npm run build
npm run preview
```

构建脚本将 sky 目录里的三段数据合并成原始 4K 天空，用 assets.json 中的 SHA-256 验证文件。静态页面只需 dist，支持子目录部署。GitHub Pages 采用手动运行的 Actions 工作流。

## 来源与权利

[素材说明](ASSETS.md) · [完整署名](public/credits.html) · [MIT 许可](LICENSE)

地理数据 ©swisstopo。原程序改编自 norio / tokyo-platform。第三方音乐、录音、图像和数据的权利归各自权利人。钢琴和黑洞录音的公开使用及再分发授权尚未确认，软件许可不涵盖这些素材。

## Luna · 摘月

正式版保留完整钢琴演奏。等待段长 14.62 秒，前行越过触发线后用 3 秒交叉淡化衔接到曲中 96.216 秒，月亮完全展开时对应 109.516 秒重音。夜景稳定后，沿右弯进入观景台的路面或两侧草地，即可触发摘月。每局一次。

桌面、iPhone 和 iPad 共用同一个入口。Apple 触屏设备自动选择轻量资源。构建脚本校验正式版全部 25 个文件。
