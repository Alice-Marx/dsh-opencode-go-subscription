# dsh-opencode-go-subscription

[![version](https://img.shields.io/badge/version-0.2.0-blue)](https://github.com/Alice-Marx/dsh-opencode-go-subscription/releases)
[![npm](https://img.shields.io/npm/v/dsh-opencode-go-subscription)](https://www.npmjs.com/package/dsh-opencode-go-subscription)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![dsh](https://img.shields.io/badge/DSH-0.3.0--rc.5-4D6BFE)](https://github.com/deepseek-ai/deepseek-harness)
[![node](https://img.shields.io/badge/node-%E2%89%A522-339933)](https://nodejs.org)

**在 DeepSeek Harness（DSH）里用上 OpenCode Go 订阅套餐：填一次 API Key，写好提供商配置，随时看到 5 小时、每周、每月的额度。**

English · [README.en.md](README.en.md)

![DSH 设置 → OpenCode Go：已连接、三条额度窗口和默认模型](assets/settings.png)

> 真实界面截图（DSH 0.3.0-rc.5，隔离的测试 profile）。图里的密钥来自测试环境，已打码。DSH 0.4.0-rc.2 上的同一页面也已实测。

## 它解决什么

DSH 0.3 已经内置了 `opencode-go` 这个 pi-ai 提供商路由，但要手动做完三件事才能用：在凭据库写入 `OPENCODE_API_KEY`、在 `llm-pi-ai` 的 `providers` 里声明 `opencode-go`、再把默认模型切过去。同时 OpenCode Go 的 5 小时滚动 / 每周 / 每月三条额度并没有出现在 DSH 里，只能去控制台看。

这个插件把三件事收进一个页面：

- **设置 → OpenCode Go**：粘贴 Key，一键验证、保存、写入提供商并设置默认模型；三张额度卡片带进度条、已用百分比、重置倒计时和绝对时间。
- **输入区下方的小胶囊**：随时显示 `5 小时 · 每周 · 每月` 的已用百分比，点开是完整三窗口面板。
- **断开连接**：移除本插件保存的密钥和它写入的提供商配置（只移除自己写的那份）。
- **安全**：Key 只存在 DSH 凭据库（`OPENCODE_API_KEY`），只在宿主端发送给 `opencode.ai`，浏览器永远拿不到明文，也不显示尾号。

## 快速开始

前置条件：**DSH 0.3.0-rc.5 或 DSH 0.4.0-rc.2 及以上**（`engines.dsh: ^0.3.0-rc.5 || ^0.4.0-rc.2`），以及一个 OpenCode Go 订阅的 API Key（在 [OpenCode Console](https://opencode.ai/console) 创建）。

### 1. 安装

在 DSH Desktop / Web 里：**插件 → 添加插件**，填入包名或本地目录。或者用命令行：

```bash
# 从 npm 安装（推荐）
dsh plugin add dsh-opencode-go-subscription

# 从 GitHub 安装（需要本机 git）
dsh plugin add github:Alice-Marx/dsh-opencode-go-subscription

# 或在源码目录直接安装（开发时用，会以 link 方式挂载）
dsh plugin add /path/to/dsh-opencode-go-subscription
```

在 **插件 → 添加插件** 里也可以直接填 npm 包名 `dsh-opencode-go-subscription`。

npm 页面：<https://www.npmjs.com/package/dsh-opencode-go-subscription>（`npm view dsh-opencode-go-subscription` 可看版本与 `dist-tags`）。

> Desktop 的 profile 由应用独占管理，命令行的 `--profile desktop` 会被拒绝；桌面版请在 **插件** 页面里安装。Web / Headless 用 `dsh plugin --profile web add ...`。

安装后打开 **设置 → OpenCode Go**（或点输入区下方的 `OpenCode Go` 胶囊）。

### 2. 连接

1. 粘贴 API Key，点 **连接并启用 OpenCode Go**。
2. 插件先用 `GET https://opencode.ai/inference/go/v1/usage` 验证 Key；通过后把 Key 存进 DSH 凭据库的 `OPENCODE_API_KEY`，再把 `opencode-go` 写进 `llm-pi-ai` 的 `providers`，并把上面下拉框里选的模型设为新会话默认模型。
3. 看到「已连接」和三条额度窗口即成功。回到对话，输入区下方的胶囊会显示 `OpenCode Go ● 5 小时 0% ● 每周 0% ● 每月 0%`。

![输入区下方的额度胶囊和展开的三窗口面板](assets/dock.png)

> 同一张真实截图：胶囊在输入区下方，点开后是 5 小时 / 每周 / 每月三张卡片。

### 3. 开始对话

新会话会用你选择的 `opencode-go` 模型。已有会话可以在输入区的模型选择器里切换，模型列表来自 DSH 内置的 pi-ai 目录（0.3.0-rc.5 带 31 个 `opencode-go` 对话模型，0.4.0-rc.2 带 32 个）。插件在请求准备阶段会给缺少 `sessionId` 的辅助调用补一个稳定的 `x-opencode-session`，普通对话由 DSH/pi-ai 自己带上。

## 功能细节

### 额度窗口

OpenCode 官方 usage 接口返回 `rolling`（5 小时滚动）、`weekly`、`monthly` 三个窗口，`percent` 是**已用**百分比：

| 窗口 | 含义 | 重置 |
| --- | --- | --- |
| 5 小时窗口 | 当前 5 小时滚动额度 | 接口给的 `resetsAt` |
| 每周窗口 | 每周额度 | 同上 |
| 每月窗口 | 每月额度 | 同上 |

- 百分比 ≥ 60% 用警告色，≥ 85% 用错误色，其余为成功色（全部走 DSH 主题 token，深浅色自动适配）。
- 宿主端缓存 30 秒（`cacheMs`），同一把 Key 的并发刷新会合并；**刷新** 按钮带 `?refresh=1` 强制绕过缓存。
- 刷新失败时保留上一次成功的数值并标记为陈旧（stale），页面显示黄色提示。
- 401/403 会明确提示 Key 被拒绝；超时、网络错误、非 JSON 都有对应提示，不会白屏。
- 页面每 30 秒、胶囊每 60 秒重新读取一次状态。

### 连接与默认模型

- **保存密钥**：`credentials.set('OPENCODE_API_KEY', key)`。输入框留空时不会覆盖已保存的 Key。
- **写入提供商**：`settings.mutate('llm-pi-ai', [{op:'set', path:['providers','opencode-go','apiKeyEnv'], value:'OPENCODE_API_KEY'}, {op:'set', path:['providers','opencode-go','displayName'], value:'OpenCode Go'}], revision)`。只设这两个字段，模型列表、协议（Anthropic / OpenAI Completions / OpenAI Responses / Google）全部沿用 DSH 内置的 pi-ai 目录；冲突时自动重读 revision 重试一次。
- **默认模型**：`agentDefaultModel.saveSelection({provider:'opencode-go', model})`，只影响新会话。也可以只改默认模型而不动 Key（**设为默认** 按钮）。
- **断开连接**：`credentials.unset('OPENCODE_API_KEY')` 并移除 `providers.opencode-go`——前提是它只有本插件写的 `apiKeyEnv` / `displayName` 两个字段；如果你自己加过 `timeoutMs`、`models` 等字段，只删 Key，保留提供商并提示。
- **兼容旧 Key 名**：读取顺序是 `providers.opencode-go.apiKeyEnv` → `OPENCODE_API_KEY` → `OPENCODE_GO_API_KEY` → 进程环境变量。

### 状态接口

所有接口都在同源路径 `/dsh-opencode-go-subscription/*` 下，返回 JSON，`cache-control: no-store`。POST 只接受同源 / `dsh-app://` 来源（校验 `Origin` 与 `Host`），否则 403。

| 方法与路径 | 作用 |
| --- | --- |
| `GET /state` | 连接状态、Key 是否解析到、脱敏提示、提供商、默认模型、模型列表、额度（`?refresh=1` 跳过缓存） |
| `POST /setup` | `{apiKey, model?}`：验证 → 存 Key → 写提供商 → 设默认模型 → 返回新状态 |
| `POST /default-model` | `{model}`：只改默认模型（模型必须在 `opencode-go` 目录里） |
| `POST /disconnect` | 移除 Key 和本插件写入的提供商配置 |

### 配置项（`cordis.patch.yml` 的 `config`）

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `usageUrl` | `https://opencode.ai/inference/go/v1/usage` | 官方 usage 端点；一般不用改 |
| `apiKeyEnv` | `OPENCODE_API_KEY` | 写入凭据库的引用名 |
| `cacheMs` | `30000` | 宿主端 usage 缓存毫秒数，`0` 关闭 |
| `timeoutMs` | `15000` | 单次 usage 请求超时（1000–60000） |

```yaml
- id: opencode-go-subscription
  config:
    cacheMs: 60000
```

## 隐私与安全

- API Key 只保存到 DSH 凭据库（`<DSH_HOME>/.credentials.yaml`），不写进 `cordis.patch.yml`，不进浏览器 `localStorage`，不进日志。
- 浏览器拿到的状态里只有 `keyResolved`、`keySource` 和固定的 `••••••••`，**没有明文，也没有尾号**。
- Key 只发送给 `https://opencode.ai/inference/go/v1/usage`（`Authorization: Bearer`），用来验证和查询额度；对话请求由 DSH 的 `llm-pi-ai` 适配器直接发往 pi-ai 目录里的官方地址。
- 插件不读取 OpenCode 本地数据库、`auth.json`，也不代管其他提供商的 Key。
- 断开连接是回退方式：移除本插件保存的 Key 与提供商配置；若要彻底卸载，再到 **插件** 页面移除 `dsh-opencode-go-subscription`。

## 兼容性与已知限制

- 实测于 **DSH 0.3.0-rc.5** 与 **DSH 0.4.0-rc.2**（Web，Windows，Edge/Chromium）：两版都走通了 安装 → 设置页 → 连接 → 额度 → 默认模型 → 真实对话 → 胶囊。`engines.dsh` 声明 `^0.3.0-rc.5 || ^0.4.0-rc.2`。
- 0.4 的 pi-ai 目录有变化：新增 `deepseek-v4.1-flash-fast`、`glm-5.3-fast`、`kimi-k3.1-pro-fast` 等，移除了 `muse-ember-1.1-free`、`muse-spark-1.2-contributor`、`muse-spark-1.3-contributor`，并多了 5 个 `typesafe-system-one` 分类器模型（插件列表不展示它们）。连接后的列表以 DSH 的实时目录为准；未连接时用内置的 35 个模型并集（0.3 + 0.4）作回退。
- 使用 DSH 内置的 `opencode-go` 提供商路由；如果 DSH 的 pi-ai 目录还没收录某个新模型（比如控制台里刚发布的），模型选择器里暂时看不到它，可以等 DSH 升级或自行在 `llm-pi-ai` 的 `providers.opencode-go.models` 里补充。
- 额度百分比是官方接口给的**套餐内用量**；超出套餐后的余额计费不在这个接口里，页面也不会显示余额。
- Web 测试 profile 的完整流程已实测：安装 → 设置页 → 连接 → 默认模型 → 真实对话 → 胶囊。
- 也已通过插件管理装进本机 DSH Desktop 的 desktop profile（bundle + link）；宿主侧路由已注册（未登录访问返回 401 而不是 404）。桌面窗口内的界面未目视验证；如果界面没有立即出现，重启 DSH Desktop 即可加载。
- 界面文案支持简体中文和英文；其他语言回退到英文。
- 没有做余额计费、多账号、会话级花费统计——那是另一个量级的功能。

## 常见问题

- **「未连接」但环境变量里明明有 Key**：在设置页点一次 **刷新**。插件读取的是 `providers.opencode-go.apiKeyEnv` → `OPENCODE_API_KEY` → `OPENCODE_GO_API_KEY`，如果 Key 在别的环境变量名下，请把它粘贴进设置页保存一次。
- **保存时报「no credential store」**：当前 profile 没有 `dsh-credentials-local`，无法写凭据库；此时请直接 export `OPENCODE_API_KEY`。
- **提示 `llm-pi-ai settings section is not present`**：这个 profile 没启用 `llm-pi-ai`（DSH 0.3 的 Web 默认配置自带），请在 **设置 → 模型** 里确认。
- **对话报 `MissingSessionID`**：普通对话不会；如果你自己写脚本直接调 Go 网关，需要带 `x-opencode-session` 请求头。
- **刷新失败**：旧数据会保留并标为陈旧；先看错误文案（HTTP 401/403 是 Key 被拒，超时/网络错误看代理和连通性）。

## 开发与测试

纯 ESM，无运行时依赖，无构建步骤。

```bash
node --check index.js client.js lib/usage.js
node --test test/*.test.mjs
```

- `test/usage.test.mjs`：usage 载荷归一化、容错、脱敏。
- `test/host.test.mjs`：用假的 ctx / fetch 覆盖状态、setup（验证 → 存 Key → 写提供商 → 默认模型）、缓存与刷新、陈旧回退、网络错误、断开连接、HTTP 分发与同源校验。共 18 个用例。
- 真实环境验证记录见 [CHANGELOG.md](CHANGELOG.md)：隔离 Web profile 安装、通过界面连接真实 Key、实际发出一条 `opencode-go` 对话并收到 `pong`、胶囊与设置页截图。
- 项目结构：`index.js`（宿主插件与路由）、`client.js`（设置页与胶囊，`window.__ModuleLoader__` 工厂）、`lib/usage.js`（纯函数）、`locale/`（插件元数据与多语言）、`cordis.patch.yml`（bundle 层）。

## 致谢

本插件是独立实现，代码为原创；下面这些项目和资料提供了产品思路与接口事实，特此致谢：

- **[OpenCode](https://opencode.ai)** — Go 订阅、官方 usage 接口与文档（<https://opencode.ai/docs/console/go/>）；pi-ai 的 `opencode-go` 提供商目录（`@earendil-works/pi-ai`，DSH 0.3.0-rc.5 内置 1.9.0，0.4.0-rc.2 内置 1.11.0）。
- **[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)** — `dsh-doc` 的插件开发文档（bundle patch、`settings.section`、`conversation.composer.dock`、`llm-pi-ai/request-headers`、`dsh-settings` 的 `describe`/`mutate`）与源码（0.3.0-rc.5）。
- **[viztor/dsh-opencode-patch](https://github.com/viztor/dsh-opencode-patch)**（MIT）— 让我们知道 DSH 0.3 下 OpenCode 生态的现状（会话亲和、网关请求头、Go 额度监控）；本插件没有复用其代码。
- **[yascitom/dsh-opencode-go-box](https://github.com/yascitom/dsh-opencode-go-box)**（MIT）— 三窗口（5h/weekly/monthly）额度面板与输入区下方胶囊的交互思路；没有复用其代码。
- **[BeiZi6/dsh-opencodego-usage](https://github.com/BeiZi6/dsh-opencodego-usage)**（MIT）— 同源 usage 代理、在设置页查看额度的产品形态；没有复用其代码。
- **[Duskriver/dsh-opencode-go](https://github.com/Duskriver/dsh-opencode-go)**（MIT）— 较完整的 OpenCode Go 订阅插件，让我们确认了「Key 写入凭据库 + `providers.opencode-go` + 默认模型」这条 DSH 0.3 的正路；没有复用其代码。
- **[WquGuru 的文章](https://x.com/wquguru/article/2087933028882579463)** 与 **[NodeSeek 讨论](https://nodeseek.com/post-875838-1)** — 社区使用经验与 prompt cache 注意事项。
- **[@opencode/console](https://www.npmjs.com/package/@opencode/console)**（官方 DSH 插件）— `llm-pi-ai/request-headers` 监听与 `x-opencode-session` 的用法参考；没有复用其代码。

## 许可证

[MIT](LICENSE) © 2026 Alice-Marx

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=Alice-Marx/dsh-opencode-go-subscription&type=Date)](https://star-history.com/#Alice-Marx/dsh-opencode-go-subscription&Date)
