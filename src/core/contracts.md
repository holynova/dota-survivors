# 战斗接线约定

ESM 统一从 `./src/core/index.js` 导入下列命名导出。秒，像素，弧度（面朝右 0，向下正），世界 x±1200 y±800。全部坐标为碰撞中心。数组动态移除，请用 id 追踪。纯数据可 JSON 序列化。

- `HEROES` 为按 id 索引的字典。值为 {id,name,title,desc,attack,ult,ultDesc,color}，ember 烬锋·赫铎，frost 霜翎·伊瑟，storm 雷契·维迦斯。attack/ult 均中文名。
- `ENEMIES` 同样字典，值含 {id,name}。grunt 灰皮地鬼、hound 赤牙猎犬、archer 骸骨弓手、brute 铁甲巨魔、wisp 紫色幽魂、reaver 双斧督军（精英）、oracle 邪眼祭司（精英）、boss 灭世魔君（巨角魔王）。精英和 Boss 都有 elite=true。雷灵为紫电球。
- `ITEMS` 字典，6 件基础装备 blade 锻刃、fang 血牙、wing 风羽、prism 魔晶、heart 熔心、coil 雷环。6 件合成装备 cleave 裂地战斧、feast 饮血王冠、volley 飓风长弓、nova 极寒棱镜、arc 天罚权杖、swarm 风暴法球。值 {id,name,desc,cost,parts?:[id,id],hero?:id}。合成装备 cost 是额外费用。不同英雄通用。
- `TALENTS` 字典，三英雄各有三个专属觉醒，6 级的 `choices` 只取该英雄的分支。选择后 `s.talent` 保存其 id，触发 `awaken` 事件。
- `SKILLS` 字典，id 为 power（攻击）、tempo（攻速）、reach（范围）、armor（减伤回血）、focus（暴击）、flux（充能）、magnet（吸取）、main（本命强化，英雄头像）。值含 {id,name,desc,max}。神符 heal 绿生命、haste 金加速、fury 红双倍、vacuum 蓝吸取。
- `createGame({hero:'ember',mode:'trial'|'normal',seed:123})` 返回状态 s。每渲染帧调用 `advance(s,dt,{x,y,dash,ult})`，内部固定步进。dt 为秒，方向 -1..1，两个技能用按下瞬间 true。暂停/商店只需界面不调用 advance。存储 JSON.stringify(s)，可用 `restoreGame(JSON.parse(...))` 返回 s 或 null。
- `s.status` 为 'playing'|'levelup'|'evolution'|'won'|'lost'。仅 playing 推进，`s.choices` 升级时 3 个 {id,name,desc,level,max,recommended:boolean,hint:string}，level 为将要得到的等级。`choose(s,id)`、`confirmEvolution(s)` 即时更新状态。进化展示读 `s.evolution` 合成物品 id。商店 `shop(s)` 返回所有物品对象数组，每项附 {owned,canBuy,reason,recommended,missing:string[]}，`buy(s,id)` 仅 playing 时，`sell(s,id)` 卖出（总价一半向下取整），行动均返回 boolean。
- s 含 hero,mode,seed,time,duration（90 或 600）,bossTime,wave,kills,elites,gold,earned,level,xp,xpNext,items（id 数组）,skills（id 到等级）,damage（总输出）,taken（总承伤）,cause（死因中文）,player,enemies,projectiles,drops,zones,summons,events。
- player {x,y,r,hp,maxHp,angle,vx,vy,invuln,dashCd,dashMax,dashing,charge,buffs}。invuln/dashing 均剩余秒，charge 0..100，buffs 为 {haste,fury} 剩余秒。enemy {id,kind,x,y,r,hp,maxHp,angle,vx,vy,elite,boss,phase,slow,flash}，kind 对应 ENEMIES，slow/flash 为剩余秒，phase 1/2。
- projectile {id,kind,x,y,vx,vy,r,hostile}，kind 'needle' 贯穿金箭、'arrow' 冰箭、'shard' 焰刃、'bolt' 敌箭、'orb' 敌魔弹。drop {id,kind,x,y,value}，kind 'xp' 或神符 id，金币直接到账。summon {id,x,y,angle}。zone {id,kind,x,y,x2,y2,r,left,duration,source}，kind 'circle'|'line'|'ring'，敌方预警，line 为线段 r 半宽，ring 半径 r 向内外各 26，left 剩余秒，source 敌人 id。
- `drainEvents(s)` 清空并返回事件数组。事件均有 type,x,y。'hit' {id,value,crit,kind} 伤害数字，'hurt'/'heal' {value} 玩家，'kill' {kind,elite,boss,id}，'slash' {angle,r} 扇形斩，'chain' {x2,y2} 电弧，'shot' {angle,kind}，'blast' {r,kind} 圆形爆炸 kind 'fire'|'ice'|'storm'|'blood'|'enemy'，'dash' {angle}，'ult' {hero}，'rune' {kind}，'spawn' {kind} 仅精英/Boss，'phase' 二阶段，'levelup'，'evolution' {item}，'won'/'lost'，'wave' {wave}。

## 补充接口

`stats(s)` 返回即时 power, interval, reach, crit, regen, hp, armor, speed, magnet, charge, dashMax, summons。商店在满格且有一件所需材料时，将该合成物的 `topUp` 设为 true，返回的 `cost` 已包含另一材料与合成费，界面按 `shop(s)` 实时报价。出售价格为 `Math.floor(valueOfItem(id)/2)`。额外导出 `RUNES`、`MASTERY`、`DT`、`WORLD`。扇形斩事件增加 `width` 表示扇形总弧度。敌人 `freeze` 为冻结剩余秒数，`casting` 为蓄力或收招剩余秒数，玩家 `frenzy` 为狂热剩余秒数。
