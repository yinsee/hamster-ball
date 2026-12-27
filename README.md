# 滚滚小仓鼠

给小朋友玩的可爱 3D 游戏。小仓鼠“团团”住在透明玻璃球里，滚着球在大房子里找钥匙，打开大门去看向日葵。不会输，也不会死。

**在线玩（手机或电脑）：** https://yinsee.github.io/hamster-ball/

    npm start          # 然后用 Chrome 打开 http://localhost:5188

    npm run phone      # 用手机玩：手机和电脑用同一个 Wi-Fi，打开它显示的网址

只有三个动作：移动（WASD 或左手拖动）、跳（空格或仓鼠按钮）、互动（E、左键或手指按钮）。旁边没有东西时，互动会打开线索和地图。点左上角的小地图或按 M 也能打开大地图。手机竖屏和横屏都可以。

| 命令 | 作用 |
|---|---|
| `npm test` | 检查锁、滚球和跳跃 |
| `node test/smoke.mjs` | 用真实键盘和鼠标检查游戏 |
| `node test/touch.mjs` | 用模拟手机的触摸检查游戏 |
| `node test/bot.mjs` | 机器人玩完三个难度 |
| `node test/perf.mjs` | 测量帧率 |
| `npm run bake` | 重新找出可以跳上去的沙发、床和桌子 |

数值在 `src/config.js`。网址加 `?seed=7` 固定布局，加 `?dev` 显示帧率。
`vendor/three/` 是 three.js 0.188.0 (MIT)。字体是 ZCOOL KuaiLe (SIL OFL 1.1)，`tools/font.sh` 生成它的小版本。
