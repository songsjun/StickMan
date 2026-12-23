# 当前状态
更新日期：2026-12-22

## 下一步
用户在 Cloudflare 部署 server/，把地址填进 game/online.js 的 SERVER，再在线上验证联机。

## 等用户决定
- 部署中转服务器（步骤见 server/README.md）
- 和陌生人对战时不显示对方的画，是否同意
- 开战的「冲啊」目前是合成声，要不要换成真实录音

## 任务
见 docs/PLAN.md

## 最近一次验证
- 版本：音效版
- 环境：Linux，Node 22，无显卡的 Chromium（模拟手机、平板、电脑尺寸）
- 命令与结果：`node --test test/*.test.js` 27 项通过；`python3 test/page.py` 全部通过
- 联机：`node server/test.mjs` 7 项、`python3 game/test/online.py` 16 项在本机通过；真实网络和手机未验证
- 未验证：音效的实际听感（AI 只用声音识别模型检查过）；各语言译文未经母语者检查；真实 iPhone、安卓、平板；真机帧数；鼠标手感；多人识别率；三档难度对真人的实际难度

## 已知问题
- 潦草的弓兵（弓和箭交叉成 Y 形）仍认不出，会提示重画
- 识别只有 1 人的真人数据

## 部署
- 仓库：https://github.com/songsjun/StickMan
- 网址：https://songsjun.github.io/StickMan/ （2026-12-22 已上线，线上文件与仓库一致）
- 每块测试通过后提交并推送到 main

## 重要决定
见 docs/DECISIONS.md

## 运行和测试方法
在 game/ 目录：`python3 -m http.server`，浏览器打开；测试命令同上。
