# Clash 扩展脚本

为 Clash Verge Rev、FlClash 和 Bettbox 提供统一代理组及分流规则。

- [CVR 版本](统一代理组扩展脚本-CVR.js) · [Raw 链接](https://raw.githubusercontent.com/TeaDrink666/clash-extension-scripts/main/%E7%BB%9F%E4%B8%80%E4%BB%A3%E7%90%86%E7%BB%84%E6%89%A9%E5%B1%95%E8%84%9A%E6%9C%AC-CVR.js)
- [FlClash / Bettbox 版本](统一代理组扩展脚本-FlClash-Bettbox.js) · [Raw 链接](https://raw.githubusercontent.com/TeaDrink666/clash-extension-scripts/main/%E7%BB%9F%E4%B8%80%E4%BB%A3%E7%90%86%E7%BB%84%E6%89%A9%E5%B1%95%E8%84%9A%E6%9C%AC-FlClash-Bettbox.js)
- [版本说明与设置](版本说明.md)

将对应脚本的完整内容复制到客户端的 JavaScript 扩展脚本编辑器，保存并重新加载配置。

显示顺序：手动选择、AI、Gemini、优选自动、低倍率优选自动、AI中转站、剔除节点、Gemini 自动。手动选择仅包含优选自动和低倍率优选自动，默认优选自动。

「AI中转站」是手动选择组，只包含手动选择、优选自动、AI 和直连，不直接包含节点。`lyy.team`、`zyzy111.xyz`、`umapis.com`、`rtoc.cc`、`priceai.cc` 及其子域名均走此组。客户端可能保留已保存的选择。

「剔除节点」列出被剩余流量、到期、订阅等名称关键词筛掉的条目，也包含代理集合中的匹配条目。这个组不参与分流，也不会被其他组引用。仅因地区或倍率不符合而没进某个优选组的节点，不属于这里。

脚本保留订阅节点与代理集合，替换机场原有代理组及路由规则。国内和局域网直连，其余通过“手动选择”；AI、Bing、Steam 及个人网站另有专用规则，使用前可按需修改。

仓库不包含订阅链接、节点凭据或客户端配置。本地修改后，需要重新复制到客户端才能生效。

低倍率优选自动：仅纳入名称标有大于 0、小于 1 倍率（如 `0.1倍率`、`0.1x`、`0.1X`、`0.1×`）的非港澳台节点，未标倍率的节点不纳入。根据名称判断，实际计费以机场为准。切换容差为 30 ms；没有匹配节点时拒绝请求。可在「手动选择」组中选用。

「优选自动」排除低倍率及港澳台节点，切换容差 15 ms；「低倍率优选自动」只纳入低倍率的非港澳台节点，切换容差 30 ms。没有匹配节点时不回退直连。

## Gemini 与其他 AI 服务分流

Gemini、AI Studio 的相关端点及 Google 账号鉴权请求走「Gemini」。Gemini 页面可能调用的 `play.google.com`、`ogs.google.com`、`apis.google.com`、`myaccount.google.com` 这四个域名也走「Gemini」，`clients6.google.com` 及其子域名同样适用。

这些域名为 Google 产品共用。Play 网页及发往 `play.google.com` 的 App 请求一并走「Gemini」。Google 搜索、YouTube、Drive 的常用域名及 `dl.google.com`、`*.gvt1.com` 等 Play 下载域名继续按通用规则分流。

Antigravity 官网及专用 API 走「Gemini」；共用的 `play.googleapis.com` 分流不变。ChatGPT / OpenAI、Claude、Grok、Perplexity 和 NotebookLM 走「AI」。「AI」使用 ChatGPT 主站测速，排除港澳台，不限制倍率。

「Gemini」保留手动选择，候选为 AI、Gemini 自动和具体节点。选择「Gemini 自动」后，按 Gemini 主站测速自动选点，允许港澳台；选择「AI」则跟随 AI 组。主站测速不等于服务解锁。

遇到出口 IP 不一致时，更新脚本后在「Gemini」组直接选择一个具体的非港澳台节点，再关闭旧连接并重新打开 Gemini。详细步骤见[版本说明中的 Gemini 分流排查](版本说明.md#gemini-分流排查)。
