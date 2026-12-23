# 联机中转服务器

只做两件事：把两个人配到一起，互相转发消息。不存数据，不看内容，没有账号。运行在 Cloudflare Workers 的 Durable Objects 上，免费额度够用。

## 部署

1. 在 Cloudflare 控制台的 Workers 页面选择导入 Git 仓库，选 `StickMan`。
2. 项目名填 `stickman`，其他全部用默认值。配置在仓库根目录的 `wrangler.toml`，推送到 main 会自动重新部署。
3. 部署后得到类似 `https://stickman.你的名字.workers.dev` 的地址，打开应显示 `stickman ok`。
4. 把地址（`https` 换成 `wss`）填进 `game/online.js` 的 `SERVER`，推送后网站上就会出现联机按钮。

游戏换网址时，要把新网址加进根目录 `wrangler.toml` 的 `ORIGINS`。

## 本机调试

```
# 在仓库根目录
npm install
npx wrangler dev --port 8787
node server/test.mjs               # 服务器测试，需要 ws 包
python3 game/test/online.py        # 两个浏览器真的对战
```

游戏在 localhost 打开时，会自动连本机的 8787 端口。
