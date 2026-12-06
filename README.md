# 星图远征 · Star Chart Expedition — 12 Galaxies · 60 Planets · 6 Salvage Cores

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/MakeFunX/star-chart-expedition/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/MakeFunX/star-chart-expedition/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

悬赏页：[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

## 游戏介绍

《星图远征》是一款明亮的 2D 星图探索游戏，核心机制是「燃料引力弹弓」：直线飞行持续耗油，擦过行星的引力环则被弹弓加速并返还燃料（飘字「SLINGSHOT +38%」「+18 FUEL」与橙色轨迹弧同框呈现因果）。远征横跨 12 个星系、60 颗程序命名的行星与 24 座站点，途中遭遇 8 种异常（太阳风暴、引力漩涡、彗星雨、辐射带、冰晶雾、磁暴、暗物质礁、时空涟漪），登陆地表驾驶漫游车采集矿石/冰晶/样本，解锁 36 条发现图鉴、购买 9 项科技、集齐 120 枚徽章，最终测绘全部 12 个星系核心。横贯星图的风暴前锋是压力层：前锋线后护盾持续损耗，预报虚线标出前锋 +0:10/+0:20 的位置供规划航线；风暴区内亮起 6 枚打捞核心信标，只能在区内护盾掉血时回收（+40 分、+18 燃料），擦着前锋边缘弹弓则触发「风暴骑乘 ×2」12 秒双倍远征分——前锋既是威胁也是得分走廊。纯静态文件，桌面浏览器离线可玩，画面全部由 Canvas 代码绘制，音效由 WebAudio 合成。

核心看点：

- 引力弹弓是续航核心：不擦环约 30 秒耗尽燃料，擦环同时获得速度与燃料，航线规划即玩法。
- 星图指挥面板同屏呈现燃料/护盾条、资源数字、核心进度与发现日志，每张截图独立可读。
- 地表漫游：遗迹、星系核心、危险区与采集飘字（+12 ORE / +8 ICE）构成完整的登陆循环。
- 异常事件有真实后果：太阳风暴横幅警告、护盾持续掉血，靠弹弓脱离或进站停靠逃逸。
- 风暴走廊：前锋预报虚线（+0:10/+0:20）+ 区内打捞核心（风险回收）+ 风暴骑乘 ×2 倍率，航线选择即时间与分数选择；地表也有一枚打捞核心，前锋临近时回收双倍分。
- 图鉴结算给出大数字进度（图鉴/核心/徽章/登陆行星）与新物种卡，远征成果一目了然。

## 玩法

| 操作 | 按键 / 鼠标 |
| --- | --- |
| 飞行转向 | WASD / 方向键，或点击设定航点 |
| 登陆 / 停靠 / 起飞 | E |
| 漫游车驾驶 | WASD / 方向键 |
| 图鉴结算 | C |
| 购买科技 | 1–9（停靠时） |
| 重开远征 | R |

胜利：测绘全部 12 个星系核心。失败：燃料耗尽漂流，或护盾被异常击穿。
