# AI 全明星格斗

基于用户提供的 AI 拟人设定制作的本地双人横版格斗游戏，支持与电脑对战。界面和项目文档使用中文。

## 技术与结构

- 使用原生 HTML、CSS、JavaScript。选人和弹窗使用网页元素，对战由 Canvas 2D（二维画布）绘制，声音通过 Web Audio（浏览器音频接口）合成。
- `index.html` 是离线入口。使用按依赖顺序加载的普通脚本，以便双击启动。资源使用项目内相对路径，避免依赖联网、模块服务器或桌面原图。
- `src/roster.js` 维护角色和场地数据，`src/battle.js` 负责固定步长战斗模拟，`src/render.js` 负责画面，`src/audio.js` 负责声音，`src/main.js` 负责界面、输入和流程，`src/style.css` 定义布局。
- `src/motion.js` 统一维护十人动作支点、帧序、演示配对与 `battleKeys` 资源清单。按 `src/lighting.js`（场景与受光）、`src/effects.js`（专属技）、`src/render.js`（对战绘制）的顺序加载。实战与回放共享绘制器和战斗引擎。`src/atlas.js` 与早期图集仅供历史对照，不再随游戏加载。
- `assets/` 保存立绘、动作图集与场地。战斗判定使用逻辑坐标，独立于图片尺寸、屏幕分辨率和刷新率。
- `tests/` 使用 Node.js 内置测试工具。使用支持现代 JavaScript 的浏览器打开 `index.html` 即可运行，无需构建或安装依赖。运行 `node --test` 检查逻辑，交互和画面在浏览器中复核。
- 运行 `node tools/package.cjs` 可生成 `发行版/AI全明星格斗.html`，该文件按对战清单内嵌全部在用资源，方便单文件离线分发。改动源码或美术后需要重新生成发行版，生成物不纳入版本管理。
- GitHub Pages（静态网页托管）从公开仓库 `LeP-Ton/ai-all-star-fighters` 的 `main` 根目录发布，保留 `.nojekyll` 和相对路径。离线版通过 GitHub Releases（版本发布页）提供，固定附件名为 `AI-All-Star-Fighters.html`。

## 项目检索方法

先读 `AGENTS.md`，再读 `.agentdocs/index.md`。按索引只读与任务相关的 `.agentdocs/workflow/` 文档，最后有针对性地检索源码。禁止先全量扫描变更文档。

## 开发约定

- 先检查 Git 分支及上次相关变更的分支，若差异会影响任务，先提示。回滚须核对会话、文档和 Git 记录，只处理指定范围。
- 所有沟通、文档、必要的代码注释均用中文。回答以“会话-序号：”开头，改动后概述文件、验证及未验证项。注释优先解释特殊约束和原因。
- 每次实际代码任务在 `.agentdocs/workflow/` 新建一份 `YYYYMMDDHHmmss-简短描述.md`，同一任务合并记录。包含背景、约束、进展、改动、风险、关键决策与测试结果，并更新根索引。逐行历史留给 Git。
- 此文件只维护长期有效的架构、运行和工作规范，具体迭代记录放在变更文档里。
