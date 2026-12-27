# DotA 幸存者 · 6.83d

v0.2.0，依据用户提供的《DotA v6.83d.w3x》改编。选剑圣、卓尔游侠、众神之王、斧王或屠夫，守住中路，击败最后一只肉山。支持 10 分钟经典和 90 秒试炼。提前击杀仍需坚持至计时结束，超时还有肉山存活就进入决战。

[在线试玩](https://dota-survivors.xiaosang.cc/) · [English](README.en.md) · [GitHub](https://github.com/holynova/dota-survivors) · [地图对照表](docs/map-assets.md) · [实战规则和验收记录](docs/allstars.md)

![DotA 幸存者的五英雄酒馆](assets/screenshot.png)

<a href="https://dota-survivors.xiaosang.cc/"><img src="assets/qr.png" width="150" alt="扫码试玩 DotA 幸存者"></a>

## 开始

- 执行 `pnpm run build` 后，用浏览器打开 `dist/DotA幸存者.html` 可直接离线游玩。开发环境使用 Node 22.12 以上，执行 `pnpm install --frozen-lockfile`、`pnpm run dev`。
- WASD、方向键或在战场按住拖动走位。普攻自动进行。点击技能，按图标上的热键或数字 1 到 4 施法。默认自动释放，右下可切换手动。
- B 或点金币打开商店。金币和经验自动结算。六格装备可补差价升级、半价卖出。魔瓶自动喝，耗尽腾出格子。Esc 或空格暂停。
- 经典局每 5 秒、升级、暂停或离开时存档。新开经典局会先确认替换。试炼不会覆盖经典局。在线版、本地开发地址和离线文件各自保存进度，不会自动同步。旧原型存档保留在原有键名，无法跨版本加载。

## 原图和改编

这是非官方同人项目。仓库不包含原地图文件或魔兽客户端，原图和游戏名称的权利归各自权利人所有。

地图读取脚本核验指定文件的 SHA-256，只读 MPQ 档案、对象表和图片。导入了 57 个战斗相关条目，保留对象编号、技能归属、英雄初始属性和成长、物价及部分技能的各级参数。四块载入图、地图缩略图和 26 张图标直接来自附件。20 个英雄技能中有 9 个使用原图标。未打包的 11 张技能图标、头像、动作、中路场景与不朽盾图标用像素风格绘制。原始 3D 模型需要魔兽客户端档案，详见对照表。

战斗使用本项目的 60 Hz 模拟器。波次、伤害节奏、距离换算、经济、技能自动施放及出装简化适配幸存者玩法。背景音乐沿用项目中由 Sound 制作的原创录音，打击反馈由 Web Audio 实时合成。运行时无需魔兽客户端或外部素材服务。

## 构建和验证

| 命令 | 结果 |
| --- | --- |
| `pnpm test` | 当前地图规则与既有回归测试 |
| `pnpm run build` | 重新生成 `dist/` 网站和离线 HTML，只带本版资源 |
| `pnpm run test:ui` | 在运行的本地预览及离线文件上跑桌面和触屏尺寸检查，输出 `.artifacts/screens/683d/` |
| `pnpm run test:round` | 用 Chrome 操作宙斯进行一整场 90 秒试炼，输出 `.artifacts/round-683d/`。用 PREVIEW 指定离线文件 URL 可重测离线版 |
| `node tools/balance-classic.mjs 3` | 五名英雄、两种时长、三个种子的移动模拟。加 `IDLE=1` 进行站桩对照 |
| `node tools/import-map.mjs "/path/to/DotA v6.83d.w3x"` | 重新提取原图和对象数据，生成 `.artifacts/map/inventory.csv` 及对照文档 |

`public/dota/` 是随仓库保留的运行素材。`.artifacts/6.83d/` 下七张 PNG 是像素图集源稿的本地副本，在原图仍可用时可用 `node tools/pack-actors.mjs` 生成 WebP 和 check.png。初版排查时的原始对象表、源稿和附件均保留，常规构建无需读取这些文件。`docs/combat.md` 和 `src/core` 中的旧角色逻辑仅供旧原型回归。
