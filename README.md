# AI 全明星格斗

**[立即试玩](https://lep-ton.github.io/ai-all-star-fighters/)**　·　[下载离线单文件](https://github.com/LeP-Ton/ai-all-star-fighters/releases/latest/download/AI-All-Star-Fighters.html)　·　[逐帧看招与美术复测](https://lep-ton.github.io/ai-all-star-fighters/docs/会话3-画面复测/复测报告.html)

十位 AI 拟人角色，三座魔法擂台。可以挑战三档电脑对手，和朋友共用键盘对战，也可以进入训练模式逐招练习。电脑对手在本地运行，无需账号或模型服务。

## 腾空交锋

[观看跳击和收招](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=qwen&scene=air)　·　[查看同帧对比和十人跳击](docs/duel/腾空交锋.md)

按 `W` 跳跃，离地后按 `J` 或 `K`。在剧场点「挡下跳击」看足尖与护盾接触，点「收势」看重击后的重心回移。此选段暂停时切换对战组合会保留帧号。

[![Qwen 腾空踢击，Claude 斜举护盾](docs/duel/air.jpg)](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=qwen&scene=air)

## 十人逐帧剧场

[看四组新对战和关键帧](docs/duel/全阵容.md)　·　[打开剧场](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=gpt&scene=both)　·　[直接选 GPT 对 Grok](https://lep-ton.github.io/ai-all-star-fighters/?duel=gpt)

每名角色有 80 格动作和 8 格必杀幻灵。试试在「墨影反咒」处暂停，前进两帧，看 GLM 拦住 Kimi 的月刃。切换擂台能在同一帧比较月色、夕照和霓虹对人物与地板的影响。

[![GPT 和 Grok 在星穹圣殿同时施放必杀](docs/duel/gpt-vs-grok.jpg)](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=gpt&scene=both)

| 对战组合 | 观察重点 | 直接试玩 |
| --- | --- | --- |
| [GPT × Grok](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=gpt) | 星核脉冲与蝠翼突袭 | [星穹圣殿](https://lep-ton.github.io/ai-all-star-fighters/?duel=gpt) |
| [Gemini × SEED](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=gemini) | 双星追击与三发音符 | [霓虹之巅](https://lep-ton.github.io/ai-all-star-fighters/?duel=gemini) |
| [DeepSeek × 文心一言](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=deepseek) | 巨浪推进与落笔生花 | [樱落天阁](https://lep-ton.github.io/ai-all-star-fighters/?duel=deepseek) |
| [GLM × Kimi](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=glm) | 秘典反击与上升月刃 | [星穹圣殿](https://lep-ton.github.io/ai-all-star-fighters/?duel=glm) |
| [Qwen × Claude](https://lep-ton.github.io/ai-all-star-fighters/docs/duel/?duel=qwen) | 回风流扇与火柱落点 | [樱落天阁](https://lep-ton.github.io/ai-all-star-fighters/?duel=qwen) |

## 开始游戏

- 网页版可直接打开。离线游玩请在[发行页](https://github.com/LeP-Ton/ai-all-star-fighters/releases/latest)下载 `AI-All-Star-Fighters.html`，双击即可启动，无需解压、安装或联网。
- 使用源码包时，先完整解压，保留 `src/` 和 `assets/`，双击根目录的 `index.html`。
- 选好模式，点击头像选择角色。按 `Tab` 或点击角色名切换选手，右键点击头像直接指定对手。同一个角色可以同时上场。
- 点击场地名查看三张地图。齿轮可调整赛制、时间、音乐和震动。回车开始，`H` 查看招式说明，`Esc` 暂停或继续，`F` 全屏，`M` 静音。
- 第一次玩可以先选训练模式，按 `I` 观看角色必杀，再按 `R` 重置站位。按 `G` 让陪练格挡或静止。训练时能量常满，停止受击后体力自动恢复。
- 选择同一角色对战时，二号选手使用玫瑰色服饰和粉色脚环。技能图标外圈显示冷却进度，竖屏时画布上方另列两名选手的体力、能量与冷却。
- [逐帧看招和美术复测](docs/会话3-画面复测/复测报告.html) 支持十人、三处场地和六种动作演示。可拖动进度、半速播放或逐帧前进，查看原画与伤害的对应关系。此报告依赖项目目录，单文件游戏可独立运行。

## 对战按键

| 动作 | 1P 一号玩家 | 2P 二号玩家 |
| --- | --- | --- |
| 左右移动 | A / D | ← / → |
| 跳跃 / 格挡 | W / S | ↑ / ↓ |
| 轻击 / 重击 | J / K | 1 / 2 |
| 专属技 | L | 3 |
| 冲刺 | U | 4 |
| 必杀技 | I | 5 |

双人模式共用键盘，二号玩家可用主键盘数字行或开启数字锁定的小键盘。人机与训练模式在触屏环境提供虚拟按键。推荐横屏。

- **连招**　靠近后轻击命中，接两次轻击形成三连击。第二次也可改成重击挑空，或用专属技追击。跳跃中能发动一次空中攻击。
- **格挡**　按住格挡减伤，攻击命中前五个逻辑帧内开始格挡可免伤。配合反向冲刺拉开距离。
- **资源**　命中和受击都会获得能量。专属技有独立冷却，能量满后可消耗整条能量释放必杀。
- **必杀**　各角色有 3 至 7 段攻击，按 `H` 查看各自节奏和效果。双方同时发动时展示两名角色。同一局再次使用会缩短特写。
- **胜负**　默认每局 60 秒，三局两胜。击倒对方或时间耗尽时体力更多的一方获胜。平局不记分，再开一局。

## 角色

| 角色 | 专属技 | 用法 |
| --- | --- | --- |
| GPT | 星核脉冲 | 高速远程压制 |
| Claude | 炽焰刻印 | 预判对方落点 |
| Gemini | 双子流光 | 跟着双弹前进 |
| Grok | 夜翼突袭 | 突进近身 |
| DeepSeek | 鲸落潮汐 | 用低空浪潮击退 |
| GLM | 墨影反咒 | 结界反击 |
| Qwen | 回风流扇 | 去程与返程各能命中一次 |
| Kimi | 弦月升华 | 迎击跳跃或挑空 |
| 文心一言 | 落笔生花 | 在前方设下定身墨印 |
| SEED | 超频节拍 | 三发快攻衔接连击 |

## 开发

源码运行无须构建。开发检查使用 Node.js，已在 24 系列运行。

```sh
node --test
node tools/package.cjs
```

打包命令会重新生成单文件发行版。角色与场景的生成方式见 [美术说明](docs/美术提示词.md)，工程约定见 [AGENTS.md](AGENTS.md)。

动作补绘与施法图集见[全阵容美术记录](docs/会话3-美术提示词.md)、[千风与绯焰素材清单](docs/会话5-美术提示词.md)、[八人动作与分层场景](docs/会话6-美术提示词.md)和[腾空与收招](docs/会话7-美术提示词.md)。运行 `node tools/simulate.cjs 1` 复测普通档，编号 0 和 2 分别为简单与困难。追加 `--holdout` 使用独立随机序列复核，追加 `--quick` 可做小样本运行检查。
