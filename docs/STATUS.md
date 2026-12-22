# 当前状态
更新日期：2026-12-22

## 下一步
用户在手机上试玩第一个可玩版，按反馈调整；之后鼠标、其他人试玩，再做独立验收。

## 等用户决定
- 补充的两条规则（城堡射箭、范围暴击）是否接受
- 在 GitHub 设置里开启 Pages（main 分支，根目录）

## 任务
见 docs/PLAN.md

## 最近一次验证
- 版本：第一个可玩版，git 首次提交
- 环境：Linux，Node 22，无显卡的 Chromium（模拟手机、平板、电脑尺寸）
- 命令与结果：`node --test test/sim.test.js` 14 项通过；`python3 test/page.py` 全部通过
- 未验证：真实 iPhone、安卓、平板；真机帧数；鼠标手感；多人识别率；三档难度对真人的实际难度

## 已知问题
- 潦草的弓兵（弓和箭交叉成 Y 形）仍认不出，会提示重画
- 识别只有 1 人的真人数据

## 部署
- 仓库：https://github.com/songsjun/StickMan
- 网址：https://songsjun.github.io/StickMan/ （等待用户开启 Pages，尚未验证）
- 每块测试通过后提交并推送到 main

## 重要决定
见 docs/DECISIONS.md

## 运行和测试方法
在 game/ 目录：`python3 -m http.server`，浏览器打开；测试命令同上。
