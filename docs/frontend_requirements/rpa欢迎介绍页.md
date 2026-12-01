# RPA 欢迎 / 介绍页 - 前端需求

> 纯前端改动：后端 RPA-Browser 无接口变更，本页不调接口、不需要重新生成 hey-api SDK。

## 1. 背景

访问 `/app/rpa-browser` 原来直接落到「浏览器指纹列表」，首次进入的用户看不到
「这个 RPA 是什么、有什么优势、能拿来干嘛」，只能自己摸索。

目标：新增一个静态介绍页作为 `/app/rpa-browser` 的默认落地页，讲清定位、能力和上手路径，
并提供明确出口（不把用户困在介绍页里）。

**第一卖点是「省大模型 token」**：把重复操作固化成确定性工作流后，执行引擎不请求模型，
跑多少次都不产生 token 消耗；只有显式配置的 LLM 动作才会计费。页面需要把这个对比讲在最前面
（Hero 副文案 + 独立成本对比区），而不是只罗列「可视化编排」这类功能点。

## 2. 页面：RPA 浏览器 · 快速上手

文件：`src/views/rpa-browser/RpaWelcome.vue`（顶层路由组件，模板单根，静态内容 + 站内路由跳转）。

### 2.1 页面结构

| class | 内容 |
| --- | --- |
| `rpa-welcome__header` | `BiliPageHeader`（`hide-title`，标题由布局头部展示「RPA 浏览器 · 快速上手」） |
| `rpa-welcome__hero` | 一句话定位「在真实浏览器里，把重复操作变成可复用的工作流」+ 副文案（首句即「重复执行 0 token」）+ 主 CTA「开始使用」「浏览动作库」+ 四个能力柱 |
| `rpa-welcome__token` | 「为什么不让大模型直接干这些活」：左右两栏对比（每次都花 token / 跑一次是 0）+ 结论「大模型负责想一次，工作流负责做很多次」 |
| `rpa-welcome__features` | 「为什么用它」6 张卡（2×3 栅格）：重复执行不烧 token / 可视化编排 / 真实浏览器执行 / 有画面可观测 / 跑完有据可查 / 手动或定时触发 |
| `rpa-welcome__scenes` | 「能用来干嘛」6 张通用场景卡（含「把大模型的一次性推理固化下来」，不写具体站点细节） |
| `rpa-welcome__steps` | 「三步上手」：准备浏览器 → 编排工作流 → 上线运行 |
| `rpa-welcome__actions` | 「动作库概览」：页面操作 / 等待与响应捕获 / 取数与外部取数 / 条件与循环 / 截图 / 通知 / 资源结果标记 / LLM 动作 |
| `rpa-welcome__tips` | 提示区：实例占用互斥、日志与资源容量上限、动作与工作流可公开复用 |
| `rpa-welcome__cta` | 底部主 CTA：「开始使用」（→ 工作流管理）、「创建 / 选择浏览器」、「浏览动作库」 |

### 2.2 跳转出口

- 主 CTA「开始使用」→ `RouteName.RPA_BROWSER_WORKFLOW_MANAGEMENT`（创建 / 编辑工作流）；
- 「创建 / 选择浏览器」→ `RouteName.RPA_BROWSER_FINGERPRINT_LIST`（三步上手的第 ① 步）；
- 「浏览动作库」→ `RouteName.RPA_BROWSER_ACTION_MANAGEMENT`；
- 侧边导航新增「开始 → 介绍」（`RouteName.RPA_BROWSER_WELCOME`），随时可回到本页，
  高亮由 `BiliSideNavLayout` 按 `route.name` 自动匹配。

### 2.3 文案口径（禁止虚构）

只写当前版本真实具备的能力，禁止出现「AI 自动生成工作流」「云端集群」等尚不存在的能力。
素材来源：`RPA-Browser/app/services/execution/actions/**`（内置动作分类）、
`app/services/execution/workflow_scheduler.py`（cron 调度）、`useLiveStream.ts`（清晰度档位）、
`resource_record_crud.py` / `action_log_crud.py`（容量上限策略）、社区广场公开与 Fork 机制。

「省 token」相关口径的代码依据（可复核，避免夸大）：

- 全仓只有 `actions/llm.py` 会调用模型（`langchain_openai.ChatOpenAI`）；
  执行引擎与其它内置动作链路里没有任何模型调用 → 不含 LLM 动作的工作流，token 消耗恒为 0；
- LLM 动作是可选步骤（`action_param_models.py: LLMParams`），支持结构化输出与多模型回退；
- 动作通过 `output_variables` 把结果写入变量（`BaseActionParams` 变量契约），
  所以「模型只跑一次、结果给后续确定性步骤复用」是可实现的使用方式。

文案里不做「节省 X%」「固定成本」这类无实测数据的承诺。

## 3. 路由改动

`src/router/index.ts`：

- 新增子路由 `path: 'welcome'`，`name: RouteName.RPA_BROWSER_WELCOME`，
  组件懒加载 `@/views/rpa-browser/RpaWelcome.vue`；`meta` 与兄弟子路由一致
  （`showInHome: false` / `isHeaderShow: false`，登录态沿用父路由 `requiresLogin: true`）；
- 父路由 `/app/rpa-browser` 的 `redirect` 由指纹列表改为 `RouteName.RPA_BROWSER_WELCOME`
  （首次进入、直接粘贴、刷新都落到欢迎页）；
- 指纹列表由 `path: ''` 改为 `path: 'fingerprints'`：空路径会和父级 `redirect` 抢同一个 URL，
  导致刷新 / 后退在欢迎页与列表之间来回弹；所有既有跳转都用 `name`（无硬编码路径），不受影响。

`src/models/router/index.ts`：新增 `RouteName.RPA_BROWSER_WELCOME = 'RPA 浏览器 · 快速上手'`。

## 4. 样式与规范约束

- 禁止 `<style>` 块与 `:style`，颜色 / 尺寸只用 `src/assets/theme.css` 定义的语义 Tailwind 类，
  禁止 `var(--el-color-*)` 与 `text-[var(--...)]`；
- 组件优先 Element Plus（`el-text` / `el-button` / `el-card` / `el-tag` / `el-alert`），
  尺寸只用 default / large；
- 页面根节点用 `FlexContainer`，纵向滚动交给 `BiliSideNavLayout` 内容区的 `BiliScrollbar`，
  页面内不写 `overflow-*`；
- 模板单根（`npm run check:route-root` 校验）；
- 本页无外链跳转，不涉及 `linkPolicy.ts`；未改动 `src/api/**/hey-api/` 生成文件。

## 5. 验收

1. 打开 `/app/rpa-browser` → 展示欢迎页；刷新、直接粘贴同样落在欢迎页；前进 / 后退正常
   （列表与欢迎页路径不同，不再出现重定向回弹）；
2. 点「开始使用」进入工作流管理；侧边导航「介绍」可回到欢迎页且高亮正确；
3. 登录态 / 权限行为与兄弟路由一致（未登录仍按既有逻辑处理，不新增越权入口）；
4. 1440px 与 <768px 下布局不溢出、卡片栅格自适应；深浅主题下文字对比度正常；
5. `npm run check:route-root`、`npm run build` 通过，`npm run test:unit` 无新增失败。
