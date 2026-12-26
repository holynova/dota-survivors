# 遗迹幸存者 · Relicfall

独立的浏览器幸存者游戏。选烬锋、霜翎或雷契，靠走位、闪避、充能大招和六格装备抵挡十波敌人。6 级解锁一次本局专属觉醒。征战限时 10 分钟，试炼限时 90 秒。两种模式都要在倒计时结束前击败灭世魔君。

## 开始

- 离线直接打开 `dist/遗迹幸存者.html`，资源和音乐都在文件内。首次互动后开始播放音乐，右上角可静音。
- 开发时用 `pnpm install --frozen-lockfile` 安装依赖，`pnpm run dev` 启动 [本地游戏](http://127.0.0.1:5197/)。
- WASD、方向键或按住拖动移动。空格闪避，R 放大招，B 打开商店，1 至 3 选强化，Esc 暂停。触屏可一指走位、另一指放技能。
- 征战每三秒和暂停时自动保存在当前浏览器中。新开征战会先确认，试炼不覆盖征战。离线文件和开发地址不共享浏览器存档。
- 商店选择一件成装，可见两个材料、属性、缺口、合成费和六格背包。收集蓝晶获得经验，击杀直接结算金币。先试雷契，选雷灵契约，合天罚权杖和风暴法球。

## 美术与调研

选人页使用原创立绘，战斗中使用原创像素动作图集、场景和图标。配乐是由 Sound 生成的原创录音，打击与操作反馈通过 Web Audio 实时合成。运行时不访问第三方游戏素材服务。项目里没有打包 DOTA 原图、模型或音乐。

本轮检索分开核对了模型、图标索引与使用条款。

- [Valve 创意工坊英雄资料](https://www.dota2.com/workshop/requirements)列有为英雄装备创作准备的参考包。部分包含英雄、物品和技能生物的模型与纹理。这里的技能生物与战场全部中立单位并非同一范围。
- [OpenDota 静态数据](https://github.com/odota/dotaconstants)包含[英雄](https://github.com/odota/dotaconstants/blob/master/build/heroes.json)、[技能对应表](https://github.com/odota/dotaconstants/blob/master/build/hero_abilities.json)和[物品编号](https://github.com/odota/dotaconstants/blob/master/build/item_ids.json)。这些资料可以帮助理解分类和配方关系。
- [Steam 订户协议](https://store.steampowered.com/agreement/?l=english)第 2 节区分开发工具、同人作品和其他用途。没有把参考资料或数据索引当作独立游戏分发原资产的授权。

素材绑定集中在 `src/art.js`、`src/frames.js` 和 `tools/art.mjs`。战斗规则在 `src/core`，可以独立调整角色与装备。

## 验收和重建

- `pnpm test` 执行离线测试。`RUNS=8 SEED=408 POLICY=move,idle node tools/balance.mjs` 复测 96 局。详见[战斗设计与实测数据](docs/combat.md)。
- `pnpm run build` 重建 `dist` 下的标准静态站和离线单文件，使用仓库内已优化的素材。
- 保持 `pnpm run dev` 运行，先构建，然后执行 `pnpm run test:ui`。用本机 Chrome 在桌面、竖屏、横屏与离线页检查。测试在开发模式用状态快进覆盖关键界面，另用 `HERO=storm node tools/play.mjs` 跑一局正常计时的试炼。该脚本只读取状态，用键盘和商店按钮操作。浏览器测试结束自动关闭。
- `.artifacts/screens` 与 `.artifacts/round-storm` 保存测试截图和记录，分别由上述两项浏览器测试重建。`.artifacts/balance.jsonl` 由固定种子命令重定向生成。浏览器交互有计时和随机差异。
- `.artifacts/originals` 为本机插画和图集源文件，`node tools/art.mjs` 可由它们重新打包 `public/art` 与帧坐标。`.artifacts/paint` 是初始画稿。保留源图、原始 WAV 与同名的续作数据，常规构建和测试不依赖这些工作底稿。
