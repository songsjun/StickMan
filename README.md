# 画小人打仗

照着范例画火柴人，认出来就立刻上战场。先画 30 秒攒兵，再边打边画，推倒对方城堡就赢。支持手指、触控笔和鼠标，对手是 AI。

Draw stick figures and watch them fight. Available in 9 languages.

在线玩：https://songsjun.github.io/StickMan/

## 运行

```
cd game
python3 -m http.server
```

用浏览器打开 http://localhost:8000 。不需要服务器程序，也不需要编译。

## 测试

```
node --test game/test/*.test.js     # 战斗规则、平衡与多语言
python3 game/test/page.py           # 在浏览器里实际玩一局，需要 playwright
```

## 部署

GitHub Pages 从 `main` 分支的根目录发布，推送后自动更新。根目录的 `index.html` 只负责跳转到 `game/`。

## 目录

- `game/`：游戏。`sim.js` 是战斗规则，`recognize.js` 和 `model.js` 是识别，`i18n.js` 是各语言文字，`sound.js` 是音效（`sounds.html` 可试听），`audio/` 是欢呼录音及来源，`game.js` 是画面与操作。
- `game/duel.js`、`game/online.js`：联机对战。`server/` 是联机用的中转服务器，部署方法见 `server/README.md`。
- `experiments/recognition/`：识别模型的训练代码，以及早期的识别测试网页（`site/`）。
- `docs/`：需求、验收标准、方案、决策记录和当前状态。接手项目先读 `docs/STATUS.md`。

## 重新训练识别模型

需要 gcc、Python、PyTorch 和 NumPy。

```
cd experiments/recognition
gcc -O3 gen.c -o gen -lm
./gen 170000 11 tr.img tr.lab && ./gen 8000 99 te.img te.lab && ./gen 400 7 js.img js.lab js.json
python3 train.py
(printf 'const MODEL='; cat model.json; echo ';') > ../../game/model.js
```
