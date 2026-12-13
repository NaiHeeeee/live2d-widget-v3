# 流萤 Live2D 看板娘

基于 [letere-gzj/live2d-widget-v3](https://github.com/letere-gzj/live2d-widget-v3) 和 Cubism SDK for Web 5，使用 [Scighost/Firefly 的流萤模型](https://github.com/Scighost/Firefly/tree/main/model)。支持 WebGL 2 和 moc3 模型。

## 1.4.1

- 浏览器前进或后退恢复缓存页面时继续绘制，保留当前模型和交互状态。

## 1.4.0

- 扩展触摸区域，按模型轮廓限制点击范围并清理过期消息。

## 1.3.0

- 组件直接加载流萤，忽略旧版模型选择和切换按钮配置。其他模型及列表保留在仓库中。
- 轻点刘海、左右后发、蛋糕和饮料可触发表情和对话。拖动或取消触控不会触发点击。
- 视线随指针移动，停止后回正。画布移出视口或页面隐藏时暂停绘制。
- 流萤主贴图使用 4096 × 4096 无损 WebP，加载失败时回退到原始 PNG。

## 在网页中使用

将以下代码放在页面底部。自托管时请将 `base` 改成资源根目录，并保留原有目录结构。跨域部署需要允许页面读取模型及贴图。

```html
<script>
(async () => {
  const base = 'https://cdn.jsdelivr.net/npm/naihe-live2d-widget-v3@1.4.1/';
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = base + 'waifu.css';
  document.head.appendChild(style);
  for (const file of ['Core/live2dcubismcore.min.js', 'live2d-sdk.js', 'waifu-tips.js']) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(new Error(file));
      script.src = base + file;
      document.head.appendChild(script);
    });
  }
  window.initWidget({
    homePath: '/',
    cdnPath: base + 'Resources/',
    waifuPath: base + 'waifu-tips.json',
    tools: ['hitokoto', 'express', 'photo', 'info', 'quit'],
    dragEnable: false,
    dragDirection: ['x', 'y']
  });
})().catch(console.error);
</script>
```

`tools` 按数组顺序显示一言、表情、截图、项目信息和隐藏按钮。可额外加入 `asteroids` 启动小游戏。开启 `dragEnable` 后，可用 `dragDirection` 限制移动方向。关闭组件后可通过屏幕左侧的「流萤」按钮重新打开。

## 本地开发

在 `Demo` 目录执行下列命令。

```sh
npm ci
npm test
npm run build-sdk
npm run build-tips
npm start
```

`npm test` 执行 TypeScript 检查。修改 `Demo/src/sdk-v5` 或 `Demo/src/waifu-tips` 后，分别重建并提交根目录的 `live2d-sdk.js` 和 `waifu-tips.js`。样式和对话在根目录的 `waifu.css`、`waifu-tips.json`。

## 发布与授权

推送与 package.json 版本相同的数字标签（如 `1.4.1`）时发布 npm 并上传 S3 运行资源。仅推送 main 不会发布。发布后用 `npm view naihe-live2d-widget-v3 version` 核验。SDK、模型、美术与音频的使用请分别遵循原作者的授权条款。
