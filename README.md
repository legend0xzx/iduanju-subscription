# 王哲合并订阅最终版（2026-12-22）

这一包把两件事合一了，上传一次就齐：

- 29 条公开订阅合并去重后的 703 个插件（插件地址指向各原作者仓库，不用传插件文件）
- 你自己的 4 个插件：麻豆糖心Vlog 1.2.1、网黄合集 1.2.0、糖心Vlog·新分类 1.0.15、王哲工具箱 1.0.0
  这 4 个不在 29 条公开订阅里，上一版合并包没包含它们，所以单独把插件文件放进来了。

合计 707 个插件：video 511 / shortdrama 68 / comic 51 / music 43 / novel 20 / live 13 / tool 1。

## 怎么用

把包里这 6 个文件全部上传到你自己的公开 GitHub 仓库根目录：
subscription.json、madou-tangxin.idjplugin、whab.idjplugin、tangxin.idjplugin、
wangzhe-toolbox.idjplugin、README.md（README 可传可不传）。

然后在 i短剧里添加订阅：
https://raw.githubusercontent.com/<你的用户名>/<仓库名>/main/subscription.json

这样原来 32 条缩减为：1 条合并订阅 + 第 2 条 MusicFree + 第 5 条 DsPlayer + 3 条 token 订阅。

## 注意

- 这是 2026-12-22 快照，原作者更新后合并版版本号不自动跟随；要刷新找 Muse 重新合并覆盖上传，链接不变。
- 3 条带 token 的订阅没有并入，也不要把 token 地址写进公开仓库。
- 707 个插件一次列出，打开订阅列表可能稍慢，属正常。
