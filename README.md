# Clash 扩展脚本

为 Clash Verge Rev 和 FlClash 提供统一代理组及分流规则。

- [CVR 版本](统一代理组扩展脚本-CVR.js) · [Raw 链接](https://raw.githubusercontent.com/TeaDrink666/clash-extension-scripts/main/%E7%BB%9F%E4%B8%80%E4%BB%A3%E7%90%86%E7%BB%84%E6%89%A9%E5%B1%95%E8%84%9A%E6%9C%AC-CVR.js)
- [FlClash 版本](统一代理组扩展脚本-FlClash.js) · [Raw 链接](https://raw.githubusercontent.com/TeaDrink666/clash-extension-scripts/main/%E7%BB%9F%E4%B8%80%E4%BB%A3%E7%90%86%E7%BB%84%E6%89%A9%E5%B1%95%E8%84%9A%E6%9C%AC-FlClash.js)
- [版本说明与设置](版本说明.md)

将对应脚本的完整内容复制到客户端的 JavaScript 扩展脚本编辑器，保存并重新加载配置。

包含手动选择、优选自动、低倍率优选自动、自动选择、故障转移、优选均衡、AI 七个代理组。优选组排除港澳台节点，AI 组手动选择节点。

脚本保留订阅节点与代理集合，替换机场原有代理组及路由规则。国内和局域网直连，其余通过“手动选择”；AI、Bing、Steam 及个人网站另有专用规则，使用前可按需修改。

仓库不包含订阅链接、节点凭据或客户端配置。本地修改后，需要重新复制到客户端才能生效。

低倍率优选自动：仅纳入名称标有大于 0、小于 1 倍率（如 `0.1倍率`、`0.01倍率`）的非港澳台节点，未标倍率的节点不纳入。根据名称判断，实际计费以机场为准。沿用优选自动的测速设置；没有匹配节点时拒绝请求。手动选择和 AI 组均可选择此组。

## Gemini 分流

Gemini、AI Studio 的相关端点以及 Google 账号鉴权请求走「AI」。Google 搜索、YouTube、Drive 和 Play 的常用域名继续按通用规则分流。其他 Google 产品使用 `accounts.google.com` 或 `oauth2.googleapis.com` 登录时，这两个域名也走「AI」。

遇到出口 IP 不一致时，更新脚本后在「AI」组直接选择一个具体的非港澳台节点，再关闭旧连接并重新打开 Gemini。「AI」组已移除「优选均衡」直选项。详细步骤见[版本说明中的 Gemini 分流排查](版本说明.md#gemini-分流排查)。
