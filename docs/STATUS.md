# 当前状态
更新日期：2026-12-22

## 下一步
用户在手机上试玩第一个可玩版，按反馈调整；之后鼠标、其他人试玩，再做独立验收。

## 等用户决定
- 胜利声选哪一种（game/sounds.html 试听，选定后删掉另外两种）
- 补充的两条规则（城堡射箭、范围暴击）是否接受

## 任务
见 docs/PLAN.md

## 最近一次验证
- 版本：音效版
- 环境：Linux，Node 22，无显卡的 Chromium（模拟手机、平板、电脑尺寸）
- 命令与结果：`node --test test/*.test.js` 22 项通过；`python3 test/page.py` 全部通过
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
